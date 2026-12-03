//! # `prometheus-bridge`
//!
//! L1 — Ponte de extração somente leitura.
//!
//! Este crate é o contrato pelo qual uma fonte de simulação determinística
//! publica quadros para o renderizador PROMETHEUS. Ele não conhece o domínio da
//! simulação, não depende de GPU e não aloca no caminho de admissão.
//!
//! ## Invariantes
//!
//! | ID | Invariante | Onde é imposto |
//! | :-- | :-- | :-- |
//! | BR-001 | a apresentação nunca escreve na fonte | [`ExtractionPort`] recebe `&self` |
//! | BR-002 | nenhum quadro sem digest de integridade | [`FrameHeader::new`] rejeita conjunto vazio |
//! | BR-003 | o tempo lógico só avança | [`FrameSequencer::admit`] exige tick estritamente crescente |
//! | BR-004 | o conjunto de domínios de digest é estável na sessão | [`FrameSequencer::admit`] compara rótulos e ordem |
//! | BR-005 | rejeição é atômica | uma admissão recusada não altera o estado do sequenciador |
//! | BR-006 | todo objeto declara proveniência | [`Provenance`] é obrigatório onde há dado visual |
//!
//! O *fingerprint* de [`FrameHeader::fingerprint`] é FNV-1a de 64 bits sobre um
//! enquadramento canônico. Ele detecta regressão; não é digest criptográfico,
//! assinatura ou prova de autenticidade.

#![forbid(unsafe_code)]

use std::fmt;

/// Versão do contrato de ponte. Incrementa quando o enquadramento canônico muda.
pub const BRIDGE_CONTRACT_VERSION: u32 = 1;

/// Número máximo de domínios de digest por quadro.
pub const MAX_DIGEST_DOMAINS: usize = 8;

/// Comprimento máximo, em bytes, de um rótulo.
pub const MAX_LABEL_BYTES: usize = 32;

const FNV_OFFSET_BASIS: u64 = 0xcbf2_9ce4_8422_2325;
const FNV_PRIME: u64 = 0x0000_0100_0000_01b3;

// ============================================================================
// Proveniência
// ============================================================================

/// Classe epistemológica de um objeto apresentado.
///
/// Herda GFX-002: somente `State` pode carregar valor publicado pela
/// simulação. `Topology` descreve estrutura; `Decoration` é ilustração.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
#[non_exhaustive]
pub enum Provenance {
    /// Valor publicado pela fonte de simulação.
    State,
    /// Estrutura declarada (conectividade, catálogo), sem valor dinâmico.
    Topology,
    /// Elemento ilustrativo, sem valor probatório.
    Decoration,
}

impl Provenance {
    /// Nome canônico, estável entre versões.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        match self {
            Self::State => "STATE",
            Self::Topology => "TOPOLOGY",
            Self::Decoration => "DECORATION",
        }
    }

    /// Indica se a classe pode transportar estado publicado pela simulação.
    #[must_use]
    pub const fn carries_published_state(self) -> bool {
        matches!(self, Self::State)
    }
}

impl fmt::Display for Provenance {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.as_str())
    }
}

// ============================================================================
// Rótulos e esquema
// ============================================================================

/// Rótulo estático validado: `[a-z][a-z0-9_]*`, até [`MAX_LABEL_BYTES`] bytes.
///
/// Rótulos são construídos na inicialização; o caminho de admissão apenas os
/// compara.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash, PartialOrd, Ord)]
pub struct Label(&'static str);

impl Label {
    /// Valida e cria um rótulo.
    ///
    /// # Errors
    ///
    /// [`BridgeError::InvalidLabel`] quando o texto é vazio, longo demais ou
    /// contém caractere fora de `[a-z0-9_]`, ou não começa por letra.
    pub const fn new(text: &'static str) -> Result<Self, BridgeError> {
        let bytes = text.as_bytes();
        if bytes.is_empty() {
            return Err(BridgeError::InvalidLabel { reason: "empty" });
        }
        if bytes.len() > MAX_LABEL_BYTES {
            return Err(BridgeError::InvalidLabel { reason: "too long" });
        }
        if !bytes[0].is_ascii_lowercase() {
            return Err(BridgeError::InvalidLabel {
                reason: "must start with a-z",
            });
        }
        let mut index = 1;
        while index < bytes.len() {
            let byte = bytes[index];
            if !(byte.is_ascii_lowercase() || byte.is_ascii_digit() || byte == b'_') {
                return Err(BridgeError::InvalidLabel {
                    reason: "allowed bytes are a-z, 0-9 and _",
                });
            }
            index += 1;
        }
        Ok(Self(text))
    }

    /// Texto do rótulo.
    #[must_use]
    pub const fn as_str(self) -> &'static str {
        self.0
    }
}

impl fmt::Display for Label {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        f.write_str(self.0)
    }
}

/// Identidade versionada do esquema publicado pela fonte.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct SchemaId {
    name: Label,
    version: u32,
}

impl SchemaId {
    /// Cria a identidade de esquema.
    ///
    /// # Errors
    ///
    /// [`BridgeError::InvalidSchemaVersion`] quando `version` é zero.
    pub const fn new(name: Label, version: u32) -> Result<Self, BridgeError> {
        if version == 0 {
            return Err(BridgeError::InvalidSchemaVersion);
        }
        Ok(Self { name, version })
    }

    /// Nome do esquema.
    #[must_use]
    pub const fn name(self) -> Label {
        self.name
    }

    /// Versão do esquema (sempre maior que zero).
    #[must_use]
    pub const fn version(self) -> u32 {
        self.version
    }
}

impl fmt::Display for SchemaId {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}@v{}", self.name, self.version)
    }
}

// ============================================================================
// Tempo de simulação
// ============================================================================

/// Tempo de simulação em segundos SI, finito e não negativo.
///
/// A igualdade compara a representação binária: dois tempos são iguais
/// somente quando a fonte publicou exatamente os mesmos bits.
#[derive(Debug, Clone, Copy)]
pub struct SimSeconds(f64);

impl SimSeconds {
    /// Valida e cria um tempo de simulação.
    ///
    /// # Errors
    ///
    /// [`BridgeError::NonFiniteTime`] ou [`BridgeError::NegativeTime`].
    pub fn try_new(seconds: f64) -> Result<Self, BridgeError> {
        if !seconds.is_finite() {
            return Err(BridgeError::NonFiniteTime);
        }
        if seconds < 0.0 {
            return Err(BridgeError::NegativeTime);
        }
        // Normaliza -0.0 para +0.0 para que o enquadramento seja canônico.
        let canonical = if seconds.to_bits() == (-0.0_f64).to_bits() {
            0.0
        } else {
            seconds
        };
        Ok(Self(canonical))
    }

    /// Valor em segundos.
    #[must_use]
    pub const fn get(self) -> f64 {
        self.0
    }

    /// Representação binária IEEE 754 usada no enquadramento canônico.
    #[must_use]
    pub const fn to_bits(self) -> u64 {
        self.0.to_bits()
    }
}

impl PartialEq for SimSeconds {
    fn eq(&self, other: &Self) -> bool {
        self.to_bits() == other.to_bits()
    }
}

impl Eq for SimSeconds {}

// ============================================================================
// Digests
// ============================================================================

/// Valor de integridade de um domínio da fonte (por exemplo, um hash de estado).
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct Digest {
    domain: Label,
    value: u64,
}

impl Digest {
    /// Domínio a que o valor pertence.
    #[must_use]
    pub const fn domain(self) -> Label {
        self.domain
    }

    /// Valor publicado pela fonte.
    #[must_use]
    pub const fn value(self) -> u64 {
        self.value
    }
}

/// Conjunto ordenado e limitado de digests, sem alocação.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct DigestSet {
    entries: [Option<Digest>; MAX_DIGEST_DOMAINS],
    count: usize,
}

impl Default for DigestSet {
    fn default() -> Self {
        Self::empty()
    }
}

impl DigestSet {
    /// Conjunto vazio.
    #[must_use]
    pub const fn empty() -> Self {
        Self {
            entries: [None; MAX_DIGEST_DOMAINS],
            count: 0,
        }
    }

    /// Acrescenta um domínio ao final do conjunto.
    ///
    /// # Errors
    ///
    /// [`BridgeError::DuplicateDomain`] quando o domínio já existe, ou
    /// [`BridgeError::DigestCapacityExceeded`] quando o limite é atingido.
    pub fn with(mut self, domain: Label, value: u64) -> Result<Self, BridgeError> {
        if self.get(domain).is_some() {
            return Err(BridgeError::DuplicateDomain {
                domain: domain.as_str(),
            });
        }
        let Some(slot) = self.entries.get_mut(self.count) else {
            return Err(BridgeError::DigestCapacityExceeded {
                capacity: MAX_DIGEST_DOMAINS,
            });
        };
        *slot = Some(Digest { domain, value });
        self.count += 1;
        Ok(self)
    }

    /// Número de domínios.
    #[must_use]
    pub const fn len(&self) -> usize {
        self.count
    }

    /// Indica se o conjunto está vazio.
    #[must_use]
    pub const fn is_empty(&self) -> bool {
        self.count == 0
    }

    /// Valor de um domínio, quando presente.
    #[must_use]
    pub fn get(&self, domain: Label) -> Option<u64> {
        self.digests().find(|digest| digest.domain == domain).map(Digest::value)
    }

    /// Digests na ordem de publicação.
    pub fn digests(&self) -> impl Iterator<Item = Digest> + '_ {
        self.entries.iter().take(self.count).flatten().copied()
    }

    /// Verifica se dois conjuntos têm exatamente os mesmos domínios, na mesma ordem.
    #[must_use]
    pub fn same_domains(&self, other: &Self) -> bool {
        self.count == other.count
            && self
                .digests()
                .zip(other.digests())
                .all(|(left, right)| left.domain == right.domain)
    }
}

// ============================================================================
// Quadro
// ============================================================================

/// Cabeçalho imutável de um quadro publicado pela fonte.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct FrameHeader {
    schema: SchemaId,
    tick: u64,
    time: SimSeconds,
    digests: DigestSet,
}

impl FrameHeader {
    /// Cria um cabeçalho de quadro.
    ///
    /// # Errors
    ///
    /// [`BridgeError::EmptyDigestSet`]: um quadro sem integridade é recusado.
    pub fn new(schema: SchemaId, tick: u64, time: SimSeconds, digests: DigestSet) -> Result<Self, BridgeError> {
        if digests.is_empty() {
            return Err(BridgeError::EmptyDigestSet);
        }
        Ok(Self {
            schema,
            tick,
            time,
            digests,
        })
    }

    /// Esquema publicado.
    #[must_use]
    pub const fn schema(&self) -> SchemaId {
        self.schema
    }

    /// Passo lógico da fonte.
    #[must_use]
    pub const fn tick(&self) -> u64 {
        self.tick
    }

    /// Tempo de simulação.
    #[must_use]
    pub const fn time(&self) -> SimSeconds {
        self.time
    }

    /// Digests de integridade.
    #[must_use]
    pub const fn digests(&self) -> &DigestSet {
        &self.digests
    }

    /// FNV-1a de 64 bits sobre o enquadramento canônico do cabeçalho.
    ///
    /// Enquadramento (little-endian): versão do contrato, nome do esquema
    /// prefixado por comprimento, versão do esquema, tick, bits do tempo,
    /// número de digests e, para cada um, rótulo prefixado e valor.
    #[must_use]
    pub fn fingerprint(&self) -> u64 {
        let mut hash = Fnv1a::new();
        hash.write(&BRIDGE_CONTRACT_VERSION.to_le_bytes());
        hash.write_label(self.schema.name);
        hash.write(&self.schema.version.to_le_bytes());
        hash.write(&self.tick.to_le_bytes());
        hash.write(&self.time.to_bits().to_le_bytes());
        hash.write(&u64::try_from(self.digests.len()).unwrap_or(u64::MAX).to_le_bytes());
        for digest in self.digests.digests() {
            hash.write_label(digest.domain);
            hash.write(&digest.value.to_le_bytes());
        }
        hash.finish()
    }
}

struct Fnv1a(u64);

impl Fnv1a {
    const fn new() -> Self {
        Self(FNV_OFFSET_BASIS)
    }

    fn write(&mut self, bytes: &[u8]) {
        for byte in bytes {
            self.0 ^= u64::from(*byte);
            self.0 = self.0.wrapping_mul(FNV_PRIME);
        }
    }

    fn write_label(&mut self, label: Label) {
        let bytes = label.as_str().as_bytes();
        // Rótulos têm no máximo MAX_LABEL_BYTES bytes; o prefixo cabe em u8.
        let length = u8::try_from(bytes.len()).unwrap_or(u8::MAX);
        self.write(&[length]);
        self.write(bytes);
    }

    const fn finish(&self) -> u64 {
        self.0
    }
}

// ============================================================================
// Porta de extração
// ============================================================================

/// Porta somente leitura implementada pelo adaptador da fonte de simulação.
///
/// O receptor `&self` torna a escrita impossível pela própria porta. Um
/// adaptador que use mutabilidade interior para alterar a fonte viola BR-001 e
/// deve ser recusado em revisão; o sequenciador não consegue detectá-lo.
pub trait ExtractionPort {
    /// Esquema que esta porta publica.
    fn schema(&self) -> SchemaId;

    /// Extrai o cabeçalho do quadro atual.
    ///
    /// # Errors
    ///
    /// Qualquer [`BridgeError`] de construção do cabeçalho.
    fn extract(&self) -> Result<FrameHeader, BridgeError>;
}

// ============================================================================
// Sequenciador
// ============================================================================

/// Resultado de uma admissão aceita.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Admission {
    generation: u64,
    fingerprint: u64,
}

impl Admission {
    /// Geração local do quadro admitido, iniciando em 1.
    #[must_use]
    pub const fn generation(self) -> u64 {
        self.generation
    }

    /// Fingerprint do cabeçalho admitido.
    #[must_use]
    pub const fn fingerprint(self) -> u64 {
        self.fingerprint
    }
}

/// Admite quadros de uma única sessão de fonte, na ordem lógica.
#[derive(Debug, Clone)]
pub struct FrameSequencer {
    schema: SchemaId,
    last: Option<FrameHeader>,
    generation: u64,
    rejected: u64,
}

impl FrameSequencer {
    /// Cria um sequenciador para o esquema esperado.
    #[must_use]
    pub const fn new(schema: SchemaId) -> Self {
        Self {
            schema,
            last: None,
            generation: 0,
            rejected: 0,
        }
    }

    /// Admite um quadro ou o recusa sem alterar o estado admitido.
    ///
    /// # Errors
    ///
    /// [`BridgeError::SchemaMismatch`], [`BridgeError::TickNotIncreasing`],
    /// [`BridgeError::TimeRegressed`], [`BridgeError::DomainSetChanged`] ou
    /// [`BridgeError::GenerationExhausted`].
    pub fn admit(&mut self, header: FrameHeader) -> Result<Admission, BridgeError> {
        match self.check(&header) {
            Ok(generation) => {
                self.generation = generation;
                self.last = Some(header);
                Ok(Admission {
                    generation,
                    fingerprint: header.fingerprint(),
                })
            }
            Err(error) => {
                self.rejected = self.rejected.saturating_add(1);
                Err(error)
            }
        }
    }

    fn check(&self, header: &FrameHeader) -> Result<u64, BridgeError> {
        if header.schema != self.schema {
            return Err(BridgeError::SchemaMismatch {
                expected: self.schema,
                found: header.schema,
            });
        }
        if let Some(last) = &self.last {
            if header.tick <= last.tick {
                return Err(BridgeError::TickNotIncreasing {
                    last: last.tick,
                    found: header.tick,
                });
            }
            if header.time.get() < last.time.get() {
                return Err(BridgeError::TimeRegressed);
            }
            if !header.digests.same_domains(&last.digests) {
                return Err(BridgeError::DomainSetChanged);
            }
        }
        self.generation.checked_add(1).ok_or(BridgeError::GenerationExhausted)
    }

    /// Esquema esperado.
    #[must_use]
    pub const fn schema(&self) -> SchemaId {
        self.schema
    }

    /// Último cabeçalho admitido.
    #[must_use]
    pub const fn last(&self) -> Option<&FrameHeader> {
        self.last.as_ref()
    }

    /// Número de quadros admitidos.
    #[must_use]
    pub const fn generation(&self) -> u64 {
        self.generation
    }

    /// Número de quadros recusados.
    #[must_use]
    pub const fn rejected(&self) -> u64 {
        self.rejected
    }
}

// ============================================================================
// Erros
// ============================================================================

/// Recusas do contrato de ponte.
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
#[non_exhaustive]
pub enum BridgeError {
    /// Rótulo fora da gramática `[a-z][a-z0-9_]*` ou do limite de bytes.
    InvalidLabel {
        /// Motivo da recusa.
        reason: &'static str,
    },
    /// Versão de esquema igual a zero.
    InvalidSchemaVersion,
    /// Domínio de digest repetido.
    DuplicateDomain {
        /// Domínio repetido.
        domain: &'static str,
    },
    /// Mais domínios que [`MAX_DIGEST_DOMAINS`].
    DigestCapacityExceeded {
        /// Capacidade fixa.
        capacity: usize,
    },
    /// Quadro sem nenhum digest de integridade.
    EmptyDigestSet,
    /// Tempo `NaN` ou infinito.
    NonFiniteTime,
    /// Tempo negativo.
    NegativeTime,
    /// Esquema diferente do esperado pela sessão.
    SchemaMismatch {
        /// Esquema esperado.
        expected: SchemaId,
        /// Esquema recebido.
        found: SchemaId,
    },
    /// Tick igual ou anterior ao último admitido.
    TickNotIncreasing {
        /// Último tick admitido.
        last: u64,
        /// Tick recebido.
        found: u64,
    },
    /// Tempo de simulação anterior ao último admitido.
    TimeRegressed,
    /// Conjunto de domínios diferente do admitido na sessão.
    DomainSetChanged,
    /// Contador de geração esgotado.
    GenerationExhausted,
}

impl fmt::Display for BridgeError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            Self::InvalidLabel { reason } => write!(f, "invalid label: {reason}"),
            Self::InvalidSchemaVersion => f.write_str("schema version must be greater than zero"),
            Self::DuplicateDomain { domain } => write!(f, "duplicate digest domain `{domain}`"),
            Self::DigestCapacityExceeded { capacity } => {
                write!(f, "digest set exceeds its fixed capacity of {capacity}")
            }
            Self::EmptyDigestSet => f.write_str("frame has no integrity digest"),
            Self::NonFiniteTime => f.write_str("simulation time is not finite"),
            Self::NegativeTime => f.write_str("simulation time is negative"),
            Self::SchemaMismatch { expected, found } => {
                write!(f, "schema mismatch: expected {expected}, found {found}")
            }
            Self::TickNotIncreasing { last, found } => {
                write!(f, "tick {found} does not advance past admitted tick {last}")
            }
            Self::TimeRegressed => f.write_str("simulation time regressed"),
            Self::DomainSetChanged => f.write_str("digest domain set changed within the session"),
            Self::GenerationExhausted => f.write_str("frame generation counter exhausted"),
        }
    }
}

impl std::error::Error for BridgeError {}
