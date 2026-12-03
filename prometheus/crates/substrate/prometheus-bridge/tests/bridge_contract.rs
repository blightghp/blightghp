//! Testes de contrato BR-001…BR-006 da ponte de extração.

use prometheus_bridge::{
    BridgeError, DigestSet, ExtractionPort, FrameHeader, FrameSequencer, Label, Provenance, SchemaId, SimSeconds,
    MAX_DIGEST_DOMAINS,
};

const NAMES: [&str; MAX_DIGEST_DOMAINS + 1] = ["d0", "d1", "d2", "d3", "d4", "d5", "d6", "d7", "d8"];

fn label(text: &'static str) -> Result<Label, BridgeError> {
    Label::new(text)
}

fn schema() -> Result<SchemaId, BridgeError> {
    SchemaId::new(label("synthetic_source")?, 1)
}

fn digests(state: u64, field: u64) -> Result<DigestSet, BridgeError> {
    DigestSet::empty()
        .with(label("state")?, state)?
        .with(label("field")?, field)
}

fn frame(tick: u64, seconds: f64) -> Result<FrameHeader, BridgeError> {
    FrameHeader::new(
        schema()?,
        tick,
        SimSeconds::try_new(seconds)?,
        digests(tick, tick ^ 0xff)?,
    )
}

#[test]
fn labels_are_usable_in_const_context() {
    const STATE: Result<Label, BridgeError> = Label::new("state");
    assert!(matches!(STATE, Ok(label) if label.as_str() == "state"));
}

#[test]
fn label_grammar_rejects_ambiguous_names() {
    for text in ["", "State", "1state", "state-hash", "estado ", "ç"] {
        assert!(
            matches!(Label::new(text), Err(BridgeError::InvalidLabel { .. })),
            "label {text:?} should be rejected"
        );
    }
    assert!(matches!(
        Label::new("a_label_that_is_longer_than_thirty_two_bytes"),
        Err(BridgeError::InvalidLabel { reason: "too long" })
    ));
    assert!(Label::new("cell_patch_v2").is_ok());
}

#[test]
fn schema_version_zero_is_rejected() -> Result<(), BridgeError> {
    assert_eq!(
        SchemaId::new(label("source")?, 0),
        Err(BridgeError::InvalidSchemaVersion)
    );
    Ok(())
}

#[test]
fn time_must_be_finite_and_non_negative() {
    assert_eq!(SimSeconds::try_new(f64::NAN), Err(BridgeError::NonFiniteTime));
    assert_eq!(SimSeconds::try_new(f64::INFINITY), Err(BridgeError::NonFiniteTime));
    assert_eq!(SimSeconds::try_new(-1.0e-9), Err(BridgeError::NegativeTime));
}

#[test]
fn negative_zero_is_canonicalized() -> Result<(), BridgeError> {
    let negative = SimSeconds::try_new(-0.0)?;
    let positive = SimSeconds::try_new(0.0)?;
    assert_eq!(negative.to_bits(), positive.to_bits());
    assert_eq!(negative, positive);
    Ok(())
}

#[test]
fn br002_frame_without_digest_is_rejected() -> Result<(), BridgeError> {
    let result = FrameHeader::new(schema()?, 1, SimSeconds::try_new(0.0)?, DigestSet::empty());
    assert_eq!(result, Err(BridgeError::EmptyDigestSet));
    Ok(())
}

#[test]
fn digest_set_rejects_duplicates_and_overflow() -> Result<(), BridgeError> {
    let set = DigestSet::empty().with(label("state")?, 1)?;
    assert_eq!(
        set.with(label("state")?, 2),
        Err(BridgeError::DuplicateDomain { domain: "state" })
    );

    let mut full = DigestSet::empty();
    for name in NAMES.into_iter().take(MAX_DIGEST_DOMAINS) {
        full = full.with(label(name)?, 0)?;
    }
    assert_eq!(full.len(), MAX_DIGEST_DOMAINS);
    assert_eq!(
        full.with(label(NAMES[MAX_DIGEST_DOMAINS])?, 0),
        Err(BridgeError::DigestCapacityExceeded {
            capacity: MAX_DIGEST_DOMAINS
        })
    );
    Ok(())
}

#[test]
fn digest_order_is_part_of_the_domain_set() -> Result<(), BridgeError> {
    let forward = DigestSet::empty().with(label("a")?, 1)?.with(label("b")?, 2)?;
    let reverse = DigestSet::empty().with(label("b")?, 2)?.with(label("a")?, 1)?;
    assert!(!forward.same_domains(&reverse));
    assert_eq!(forward.get(label("b")?), Some(2));
    assert_eq!(forward.get(label("c")?), None);
    Ok(())
}

#[test]
fn br003_br005_sequencer_admits_in_order_and_rejects_atomically() -> Result<(), BridgeError> {
    let mut sequencer = FrameSequencer::new(schema()?);
    let first = sequencer.admit(frame(1, 0.001)?)?;
    let second = sequencer.admit(frame(2, 0.002)?)?;
    assert_eq!(first.generation(), 1);
    assert_eq!(second.generation(), 2);

    let before = *sequencer.last().ok_or(BridgeError::EmptyDigestSet)?;
    assert_eq!(
        sequencer.admit(frame(2, 0.002)?),
        Err(BridgeError::TickNotIncreasing { last: 2, found: 2 })
    );
    assert_eq!(
        sequencer.admit(frame(1, 0.003)?),
        Err(BridgeError::TickNotIncreasing { last: 2, found: 1 })
    );
    assert_eq!(sequencer.admit(frame(3, 0.0015)?), Err(BridgeError::TimeRegressed));

    assert_eq!(sequencer.generation(), 2);
    assert_eq!(sequencer.rejected(), 3);
    assert_eq!(sequencer.last(), Some(&before));
    Ok(())
}

#[test]
fn br004_domain_set_is_stable_within_a_session() -> Result<(), BridgeError> {
    let mut sequencer = FrameSequencer::new(schema()?);
    sequencer.admit(frame(1, 0.0)?)?;
    let drifted = FrameHeader::new(
        schema()?,
        2,
        SimSeconds::try_new(0.1)?,
        DigestSet::empty().with(label("state")?, 2)?,
    )?;
    assert_eq!(sequencer.admit(drifted), Err(BridgeError::DomainSetChanged));
    Ok(())
}

#[test]
fn schema_mismatch_is_rejected() -> Result<(), BridgeError> {
    let mut sequencer = FrameSequencer::new(schema()?);
    let other = SchemaId::new(label("synthetic_source")?, 2)?;
    let header = FrameHeader::new(other, 1, SimSeconds::try_new(0.0)?, digests(1, 2)?)?;
    assert_eq!(
        sequencer.admit(header),
        Err(BridgeError::SchemaMismatch {
            expected: schema()?,
            found: other
        })
    );
    Ok(())
}

#[test]
fn fingerprint_is_deterministic_and_sensitive() -> Result<(), BridgeError> {
    let base = frame(7, 0.007)?;
    assert_eq!(base.fingerprint(), frame(7, 0.007)?.fingerprint());
    assert_ne!(base.fingerprint(), frame(8, 0.007)?.fingerprint());
    assert_ne!(base.fingerprint(), frame(7, 0.008)?.fingerprint());

    let changed_digest = FrameHeader::new(schema()?, 7, SimSeconds::try_new(0.007)?, digests(7, 0)?)?;
    assert_ne!(base.fingerprint(), changed_digest.fingerprint());
    Ok(())
}

#[test]
fn fingerprint_framing_separates_label_boundaries() -> Result<(), BridgeError> {
    // "ab"+"c" e "a"+"bc" concatenam os mesmos bytes; o prefixo de comprimento
    // precisa distingui-los.
    let left = DigestSet::empty().with(label("ab")?, 0)?.with(label("c")?, 0)?;
    let right = DigestSet::empty().with(label("a")?, 0)?.with(label("bc")?, 0)?;
    let time = SimSeconds::try_new(0.0)?;
    let left = FrameHeader::new(schema()?, 1, time, left)?;
    let right = FrameHeader::new(schema()?, 1, time, right)?;
    assert_ne!(left.fingerprint(), right.fingerprint());
    Ok(())
}

#[test]
fn br006_only_state_carries_published_values() {
    assert!(Provenance::State.carries_published_state());
    assert!(!Provenance::Topology.carries_published_state());
    assert!(!Provenance::Decoration.carries_published_state());
    assert_eq!(Provenance::Decoration.to_string(), "DECORATION");
}

/// Fonte sintética usada para provar que a porta é somente leitura.
struct SyntheticSource {
    schema: SchemaId,
    state: Label,
    tick: u64,
}

impl ExtractionPort for SyntheticSource {
    fn schema(&self) -> SchemaId {
        self.schema
    }

    fn extract(&self) -> Result<FrameHeader, BridgeError> {
        FrameHeader::new(
            self.schema,
            self.tick,
            SimSeconds::try_new(0.0)?,
            DigestSet::empty().with(self.state, self.tick)?,
        )
    }
}

#[test]
fn br001_extraction_port_reads_without_mutating() -> Result<(), BridgeError> {
    let source = SyntheticSource {
        schema: schema()?,
        state: label("state")?,
        tick: 41,
    };
    let mut sequencer = FrameSequencer::new(source.schema());
    let first = source.extract()?;
    let again = source.extract()?;
    assert_eq!(first, again, "extraction must be a pure read");
    sequencer.admit(first)?;
    assert_eq!(source.tick, 41);
    Ok(())
}
