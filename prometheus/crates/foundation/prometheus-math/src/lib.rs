#![forbid(unsafe_code)]
//! # `prometheus-math`
//!
//! L0 — Spatial Math.
//!
//! Spatial primitives for the PROMETHEUS engine. The vector, quaternion and matrix
//! types own their vocabulary: no third-party math type appears in a public field,
//! a public signature or a public trait implementation (DEPP-001). The backing
//! representation is private and can change without a breaking release.
//!
//! Every fallible constructor rejects degenerate input (zero-length axes, non-finite
//! values, inverted bounds) by returning `None`. Plain arithmetic keeps IEEE-754
//! semantics and is not checked: overflow still yields infinity.
//!
//! The `legacy-glam-deref` feature is a one-cycle rollback (PX-0.3). It is off by
//! default and off in `prometheus-core`; enabling it restores `Deref` to the backing
//! type and therefore re-opens the leak it was created to close.

use bytemuck::{Pod, Zeroable};
use core::ops::{Add, AddAssign, Mul, Neg, Sub, SubAssign};

/// System-wide epsilon for floating-point comparisons.
pub const EPSILON: f32 = 1.0e-6;

/// Standard gravity acceleration in m/s^2.
pub const GRAVITY_Y: f32 = -9.81;

/// Squared [`EPSILON`]: the smallest squared length that still counts as a direction.
const EPSILON_SQUARED: f32 = EPSILON * EPSILON;

// ============================================================================
// Vec2
// ============================================================================

/// A 2-dimensional vector.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Vec2(glam::Vec2);

impl Vec2 {
    /// The zero vector.
    pub const ZERO: Self = Self(glam::Vec2::ZERO);
    /// The vector whose components are all one.
    pub const ONE: Self = Self(glam::Vec2::ONE);

    /// Creates a vector from its components.
    #[must_use]
    #[inline]
    pub const fn new(x: f32, y: f32) -> Self {
        Self(glam::Vec2::new(x, y))
    }

    /// Creates a vector whose components are all `value`.
    #[must_use]
    #[inline]
    pub const fn splat(value: f32) -> Self {
        Self(glam::Vec2::splat(value))
    }

    /// Creates a vector from an array of components.
    #[must_use]
    #[inline]
    pub const fn from_array(components: [f32; 2]) -> Self {
        Self(glam::Vec2::from_array(components))
    }

    /// Returns the components as an array.
    #[must_use]
    #[inline]
    pub const fn to_array(self) -> [f32; 2] {
        self.0.to_array()
    }

    /// Returns the x component.
    #[must_use]
    #[inline]
    pub const fn x(self) -> f32 {
        self.0.x
    }

    /// Returns the y component.
    #[must_use]
    #[inline]
    pub const fn y(self) -> f32 {
        self.0.y
    }

    /// Returns the dot product.
    #[must_use]
    #[inline]
    pub fn dot(self, other: Self) -> f32 {
        self.0.dot(other.0)
    }

    /// Returns the squared length.
    #[must_use]
    #[inline]
    pub fn length_squared(self) -> f32 {
        self.0.length_squared()
    }

    /// Returns the length.
    #[must_use]
    #[inline]
    pub fn length(self) -> f32 {
        self.0.length()
    }

    /// Returns the unit vector with the same direction.
    ///
    /// Returns `None` when the squared length is not finite or is at most the square
    /// of [`EPSILON`], so a zero or non-finite vector never becomes a direction.
    #[must_use]
    #[inline]
    pub fn try_normalize(self) -> Option<Self> {
        let length_squared = self.0.length_squared();
        if !length_squared.is_finite() || length_squared <= EPSILON_SQUARED {
            return None;
        }
        Some(Self(self.0.normalize()))
    }

    /// Returns the component-wise minimum.
    #[must_use]
    #[inline]
    pub fn min(self, other: Self) -> Self {
        Self(self.0.min(other.0))
    }

    /// Returns the component-wise maximum.
    #[must_use]
    #[inline]
    pub fn max(self, other: Self) -> Self {
        Self(self.0.max(other.0))
    }

    /// Linearly interpolates towards `other`; `t = 0` yields `self` and `t = 1` yields `other`.
    #[must_use]
    #[inline]
    pub fn lerp(self, other: Self, t: f32) -> Self {
        Self(self.0.lerp(other.0, t))
    }

    /// Returns `true` when every component differs from `other` by at most `epsilon`.
    #[must_use]
    #[inline]
    pub fn approx_eq(self, other: Self, epsilon: f32) -> bool {
        self.0.abs_diff_eq(other.0, epsilon)
    }

    /// Extends the vector with a z component.
    #[must_use]
    #[inline]
    pub const fn extend(self, z: f32) -> Vec3 {
        Vec3(self.0.extend(z))
    }
}

impl Add for Vec2 {
    type Output = Self;

    #[inline]
    fn add(self, rhs: Self) -> Self {
        Self(self.0 + rhs.0)
    }
}

impl Sub for Vec2 {
    type Output = Self;

    #[inline]
    fn sub(self, rhs: Self) -> Self {
        Self(self.0 - rhs.0)
    }
}

impl Mul<f32> for Vec2 {
    type Output = Self;

    #[inline]
    fn mul(self, rhs: f32) -> Self {
        Self(self.0 * rhs)
    }
}

impl Neg for Vec2 {
    type Output = Self;

    #[inline]
    fn neg(self) -> Self {
        Self(-self.0)
    }
}

impl AddAssign for Vec2 {
    #[inline]
    fn add_assign(&mut self, rhs: Self) {
        self.0 += rhs.0;
    }
}

impl SubAssign for Vec2 {
    #[inline]
    fn sub_assign(&mut self, rhs: Self) {
        self.0 -= rhs.0;
    }
}

// ============================================================================
// Vec3
// ============================================================================

/// A 3-dimensional vector.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Vec3(glam::Vec3);

impl Vec3 {
    /// The zero vector.
    pub const ZERO: Self = Self(glam::Vec3::ZERO);
    /// The vector whose components are all one.
    pub const ONE: Self = Self(glam::Vec3::ONE);
    /// The unit vector along the x axis.
    pub const X: Self = Self(glam::Vec3::X);
    /// The unit vector along the y axis.
    pub const Y: Self = Self(glam::Vec3::Y);
    /// The unit vector along the z axis.
    pub const Z: Self = Self(glam::Vec3::Z);

    /// Creates a vector from its components.
    #[must_use]
    #[inline]
    pub const fn new(x: f32, y: f32, z: f32) -> Self {
        Self(glam::Vec3::new(x, y, z))
    }

    /// Creates a vector whose components are all `value`.
    #[must_use]
    #[inline]
    pub const fn splat(value: f32) -> Self {
        Self(glam::Vec3::splat(value))
    }

    /// Creates a vector from an array of components.
    #[must_use]
    #[inline]
    pub const fn from_array(components: [f32; 3]) -> Self {
        Self(glam::Vec3::from_array(components))
    }

    /// Returns the components as an array.
    #[must_use]
    #[inline]
    pub const fn to_array(self) -> [f32; 3] {
        self.0.to_array()
    }

    /// Returns the x component.
    #[must_use]
    #[inline]
    pub const fn x(self) -> f32 {
        self.0.x
    }

    /// Returns the y component.
    #[must_use]
    #[inline]
    pub const fn y(self) -> f32 {
        self.0.y
    }

    /// Returns the z component.
    #[must_use]
    #[inline]
    pub const fn z(self) -> f32 {
        self.0.z
    }

    /// Returns the dot product.
    #[must_use]
    #[inline]
    pub fn dot(self, other: Self) -> f32 {
        self.0.dot(other.0)
    }

    /// Returns the cross product (right-handed).
    #[must_use]
    #[inline]
    pub fn cross(self, other: Self) -> Self {
        Self(self.0.cross(other.0))
    }

    /// Returns the squared length.
    #[must_use]
    #[inline]
    pub fn length_squared(self) -> f32 {
        self.0.length_squared()
    }

    /// Returns the length.
    #[must_use]
    #[inline]
    pub fn length(self) -> f32 {
        self.0.length()
    }

    /// Returns the unit vector with the same direction.
    ///
    /// Returns `None` when the squared length is not finite or is at most the square
    /// of [`EPSILON`], so a zero or non-finite vector never becomes a direction.
    #[must_use]
    #[inline]
    pub fn try_normalize(self) -> Option<Self> {
        let length_squared = self.0.length_squared();
        if !length_squared.is_finite() || length_squared <= EPSILON_SQUARED {
            return None;
        }
        Some(Self(self.0.normalize()))
    }

    /// Returns the component-wise minimum.
    #[must_use]
    #[inline]
    pub fn min(self, other: Self) -> Self {
        Self(self.0.min(other.0))
    }

    /// Returns the component-wise maximum.
    #[must_use]
    #[inline]
    pub fn max(self, other: Self) -> Self {
        Self(self.0.max(other.0))
    }

    /// Linearly interpolates towards `other`; `t = 0` yields `self` and `t = 1` yields `other`.
    #[must_use]
    #[inline]
    pub fn lerp(self, other: Self, t: f32) -> Self {
        Self(self.0.lerp(other.0, t))
    }

    /// Returns `true` when every component differs from `other` by at most `epsilon`.
    #[must_use]
    #[inline]
    pub fn approx_eq(self, other: Self, epsilon: f32) -> bool {
        self.0.abs_diff_eq(other.0, epsilon)
    }

    /// Extends the vector with a w component.
    #[must_use]
    #[inline]
    pub fn extend(self, w: f32) -> Vec4 {
        Vec4(self.0.extend(w))
    }

    /// Drops the z component.
    #[must_use]
    #[inline]
    pub fn truncate(self) -> Vec2 {
        Vec2(self.0.truncate())
    }
}

impl Add for Vec3 {
    type Output = Self;

    #[inline]
    fn add(self, rhs: Self) -> Self {
        Self(self.0 + rhs.0)
    }
}

impl Sub for Vec3 {
    type Output = Self;

    #[inline]
    fn sub(self, rhs: Self) -> Self {
        Self(self.0 - rhs.0)
    }
}

impl Mul<f32> for Vec3 {
    type Output = Self;

    #[inline]
    fn mul(self, rhs: f32) -> Self {
        Self(self.0 * rhs)
    }
}

impl Neg for Vec3 {
    type Output = Self;

    #[inline]
    fn neg(self) -> Self {
        Self(-self.0)
    }
}

impl AddAssign for Vec3 {
    #[inline]
    fn add_assign(&mut self, rhs: Self) {
        self.0 += rhs.0;
    }
}

impl SubAssign for Vec3 {
    #[inline]
    fn sub_assign(&mut self, rhs: Self) {
        self.0 -= rhs.0;
    }
}

// ============================================================================
// Vec4
// ============================================================================

/// A 4-dimensional vector.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Vec4(glam::Vec4);

impl Vec4 {
    /// The zero vector.
    pub const ZERO: Self = Self(glam::Vec4::ZERO);
    /// The vector whose components are all one.
    pub const ONE: Self = Self(glam::Vec4::ONE);
    /// The unit vector along the w axis.
    pub const W: Self = Self(glam::Vec4::W);

    /// Creates a vector from its components.
    #[must_use]
    #[inline]
    pub const fn new(x: f32, y: f32, z: f32, w: f32) -> Self {
        Self(glam::Vec4::new(x, y, z, w))
    }

    /// Creates a vector whose components are all `value`.
    #[must_use]
    #[inline]
    pub const fn splat(value: f32) -> Self {
        Self(glam::Vec4::splat(value))
    }

    /// Creates a vector from an array of components.
    #[must_use]
    #[inline]
    pub const fn from_array(components: [f32; 4]) -> Self {
        Self(glam::Vec4::from_array(components))
    }

    /// Returns the components as an array.
    #[must_use]
    #[inline]
    pub const fn to_array(self) -> [f32; 4] {
        self.0.to_array()
    }

    /// Returns the x component.
    #[must_use]
    #[inline]
    pub const fn x(self) -> f32 {
        self.0.to_array()[0]
    }

    /// Returns the y component.
    #[must_use]
    #[inline]
    pub const fn y(self) -> f32 {
        self.0.to_array()[1]
    }

    /// Returns the z component.
    #[must_use]
    #[inline]
    pub const fn z(self) -> f32 {
        self.0.to_array()[2]
    }

    /// Returns the w component.
    #[must_use]
    #[inline]
    pub const fn w(self) -> f32 {
        self.0.to_array()[3]
    }

    /// Returns the dot product.
    #[must_use]
    #[inline]
    pub fn dot(self, other: Self) -> f32 {
        self.0.dot(other.0)
    }

    /// Returns the squared length.
    #[must_use]
    #[inline]
    pub fn length_squared(self) -> f32 {
        self.0.length_squared()
    }

    /// Returns the length.
    #[must_use]
    #[inline]
    pub fn length(self) -> f32 {
        self.0.length()
    }

    /// Returns the unit vector with the same direction.
    ///
    /// Returns `None` when the squared length is not finite or is at most the square
    /// of [`EPSILON`], so a zero or non-finite vector never becomes a direction.
    #[must_use]
    #[inline]
    pub fn try_normalize(self) -> Option<Self> {
        let length_squared = self.0.length_squared();
        if !length_squared.is_finite() || length_squared <= EPSILON_SQUARED {
            return None;
        }
        Some(Self(self.0.normalize()))
    }

    /// Returns the component-wise minimum.
    #[must_use]
    #[inline]
    pub fn min(self, other: Self) -> Self {
        Self(self.0.min(other.0))
    }

    /// Returns the component-wise maximum.
    #[must_use]
    #[inline]
    pub fn max(self, other: Self) -> Self {
        Self(self.0.max(other.0))
    }

    /// Linearly interpolates towards `other`; `t = 0` yields `self` and `t = 1` yields `other`.
    #[must_use]
    #[inline]
    pub fn lerp(self, other: Self, t: f32) -> Self {
        Self(self.0.lerp(other.0, t))
    }

    /// Returns `true` when every component differs from `other` by at most `epsilon`.
    #[must_use]
    #[inline]
    pub fn approx_eq(self, other: Self, epsilon: f32) -> bool {
        self.0.abs_diff_eq(other.0, epsilon)
    }

    /// Drops the w component.
    #[must_use]
    #[inline]
    pub fn truncate(self) -> Vec3 {
        Vec3(self.0.truncate())
    }
}

impl Add for Vec4 {
    type Output = Self;

    #[inline]
    fn add(self, rhs: Self) -> Self {
        Self(self.0 + rhs.0)
    }
}

impl Sub for Vec4 {
    type Output = Self;

    #[inline]
    fn sub(self, rhs: Self) -> Self {
        Self(self.0 - rhs.0)
    }
}

impl Mul<f32> for Vec4 {
    type Output = Self;

    #[inline]
    fn mul(self, rhs: f32) -> Self {
        Self(self.0 * rhs)
    }
}

impl Neg for Vec4 {
    type Output = Self;

    #[inline]
    fn neg(self) -> Self {
        Self(-self.0)
    }
}

impl AddAssign for Vec4 {
    #[inline]
    fn add_assign(&mut self, rhs: Self) {
        self.0 += rhs.0;
    }
}

impl SubAssign for Vec4 {
    #[inline]
    fn sub_assign(&mut self, rhs: Self) {
        self.0 -= rhs.0;
    }
}

// ============================================================================
// Quat
// ============================================================================

/// A quaternion for rotations.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Quat(glam::Quat);

impl Quat {
    /// The identity rotation.
    pub const IDENTITY: Self = Self(glam::Quat::IDENTITY);

    /// Creates a quaternion from its components; the result is not normalized.
    #[must_use]
    #[inline]
    pub const fn from_xyzw(x: f32, y: f32, z: f32, w: f32) -> Self {
        Self(glam::Quat::from_xyzw(x, y, z, w))
    }

    /// Returns the components as `[x, y, z, w]`.
    #[must_use]
    #[inline]
    pub const fn to_array(self) -> [f32; 4] {
        self.0.to_array()
    }

    /// Creates a rotation of `angle_radians` around `axis` (right-handed).
    ///
    /// Returns `None` when the axis cannot be normalized (see [`Vec3::try_normalize`])
    /// or the angle is not finite.
    #[must_use]
    #[inline]
    pub fn try_from_axis_angle(axis: Vec3, angle_radians: f32) -> Option<Self> {
        let axis = axis.try_normalize()?;
        if !angle_radians.is_finite() {
            return None;
        }
        Some(Self(glam::Quat::from_axis_angle(axis.0, angle_radians)))
    }

    /// Returns the unit quaternion with the same orientation.
    ///
    /// Returns `None` when the squared length is not finite or is at most the square
    /// of [`EPSILON`].
    #[must_use]
    #[inline]
    pub fn try_normalize(self) -> Option<Self> {
        let length_squared = self.0.length_squared();
        if !length_squared.is_finite() || length_squared <= EPSILON_SQUARED {
            return None;
        }
        Some(Self(self.0.normalize()))
    }

    /// Rotates `vector` by this quaternion, which must be a unit quaternion.
    #[must_use]
    #[inline]
    pub fn mul_vec3(self, vector: Vec3) -> Vec3 {
        Vec3(self.0.mul_vec3(vector.0))
    }

    /// Returns `true` when every component differs from `other` by at most `epsilon`.
    ///
    /// The comparison is component-wise: `q` and `-q` describe the same rotation but are
    /// not approximately equal.
    #[must_use]
    #[inline]
    pub fn approx_eq(self, other: Self, epsilon: f32) -> bool {
        self.0.abs_diff_eq(other.0, epsilon)
    }
}

impl Mul for Quat {
    type Output = Self;

    /// Composes two rotations: `self * rhs` applies `rhs` first, then `self`.
    #[inline]
    fn mul(self, rhs: Self) -> Self {
        Self(self.0 * rhs.0)
    }
}

// ============================================================================
// Mat3
// ============================================================================

/// A 3x3 matrix, stored in column-major order.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Mat3(glam::Mat3);

impl Mat3 {
    /// The identity matrix.
    pub const IDENTITY: Self = Self(glam::Mat3::IDENTITY);

    /// Creates a matrix from its columns, laid out one after the other.
    #[must_use]
    #[inline]
    pub const fn from_cols_array(columns: [f32; 9]) -> Self {
        Self(glam::Mat3::from_cols_array(&columns))
    }

    /// Returns the columns, laid out one after the other.
    #[must_use]
    #[inline]
    pub const fn to_cols_array(self) -> [f32; 9] {
        self.0.to_cols_array()
    }
}

// ============================================================================
// Mat4
// ============================================================================

/// A 4x4 matrix, stored in column-major order.
#[repr(transparent)]
#[derive(Clone, Copy, Debug, PartialEq, Default, Pod, Zeroable)]
pub struct Mat4(glam::Mat4);

impl Mat4 {
    /// The identity matrix.
    pub const IDENTITY: Self = Self(glam::Mat4::IDENTITY);

    /// Creates a matrix from its columns, laid out one after the other.
    #[must_use]
    #[inline]
    pub const fn from_cols_array(columns: [f32; 16]) -> Self {
        Self(glam::Mat4::from_cols_array(&columns))
    }

    /// Returns the columns, laid out one after the other.
    #[must_use]
    #[inline]
    pub const fn to_cols_array(self) -> [f32; 16] {
        self.0.to_cols_array()
    }

    /// Creates a translation matrix.
    #[must_use]
    #[inline]
    pub fn from_translation(translation: Vec3) -> Self {
        Self(glam::Mat4::from_translation(translation.0))
    }

    /// Creates a non-uniform scale matrix.
    #[must_use]
    #[inline]
    pub fn from_scale(scale: Vec3) -> Self {
        Self(glam::Mat4::from_scale(scale.0))
    }

    /// Creates the matrix that scales, then rotates, then translates.
    ///
    /// `rotation` must be a unit quaternion.
    #[must_use]
    #[inline]
    pub fn from_scale_rotation_translation(scale: Vec3, rotation: Quat, translation: Vec3) -> Self {
        Self(glam::Mat4::from_scale_rotation_translation(
            scale.0,
            rotation.0,
            translation.0,
        ))
    }

    /// Creates a right-handed view matrix looking from `eye` towards `center`.
    ///
    /// Returns `None` when `eye` and `center` coincide, when `up` is zero, or when `up` is
    /// parallel to the viewing direction, because no orientation is defined then.
    #[must_use]
    #[inline]
    pub fn look_at_rh(eye: Vec3, center: Vec3, up: Vec3) -> Option<Self> {
        let forward = (center - eye).try_normalize()?;
        let up = up.try_normalize()?;
        if forward.cross(up).length_squared() <= EPSILON_SQUARED {
            return None;
        }
        let matrix = glam::camera::rh::view::look_at_mat4(eye.0, center.0, up.0);
        matrix.is_finite().then_some(Self(matrix))
    }

    /// Creates a right-handed perspective projection with a `0..=1` depth range.
    ///
    /// Returns `None` unless the vertical field of view lies strictly between `0` and
    /// `PI`, the aspect ratio and the near plane are positive, the far plane lies beyond
    /// the near plane, every value is finite and the resulting matrix is finite.
    #[must_use]
    #[inline]
    pub fn perspective_rh(fov_y_radians: f32, aspect_ratio: f32, z_near: f32, z_far: f32) -> Option<Self> {
        let fov_valid = fov_y_radians.is_finite() && fov_y_radians > 0.0 && fov_y_radians < core::f32::consts::PI;
        let aspect_valid = aspect_ratio.is_finite() && aspect_ratio > 0.0;
        let planes_valid = z_near.is_finite() && z_far.is_finite() && z_near > 0.0 && z_far > z_near;
        if !(fov_valid && aspect_valid && planes_valid) {
            return None;
        }
        let matrix = glam::camera::rh::proj::directx::perspective(fov_y_radians, aspect_ratio, z_near, z_far);
        matrix.is_finite().then_some(Self(matrix))
    }

    /// Multiplies the matrix by a column vector.
    #[must_use]
    #[inline]
    pub fn mul_vec4(self, vector: Vec4) -> Vec4 {
        Vec4(self.0.mul_vec4(vector.0))
    }

    /// Transforms `point` as a point: rotation, scale and translation apply.
    #[must_use]
    #[inline]
    pub fn transform_point3(self, point: Vec3) -> Vec3 {
        Vec3(self.0.transform_point3(point.0))
    }

    /// Transforms `vector` as a direction: rotation and scale apply, translation does not.
    #[must_use]
    #[inline]
    pub fn transform_vector3(self, vector: Vec3) -> Vec3 {
        Vec3(self.0.transform_vector3(vector.0))
    }

    /// Returns `true` when every element differs from `other` by at most `epsilon`.
    #[must_use]
    #[inline]
    pub fn approx_eq(self, other: Self, epsilon: f32) -> bool {
        self.0.abs_diff_eq(other.0, epsilon)
    }
}

impl Mul for Mat4 {
    type Output = Self;

    /// Composes two transforms: `self * rhs` applies `rhs` first, then `self`.
    #[inline]
    fn mul(self, rhs: Self) -> Self {
        Self(self.0 * rhs.0)
    }
}

// ============================================================================
// Transform
// ============================================================================

/// Position, rotation, and scale of an entity in world space.
/// Must be exactly 48 bytes.
#[repr(C, align(16))]
#[derive(Debug, Clone, Copy, PartialEq, Pod, Zeroable)]
pub struct Transform {
    /// The world space position.
    pub position: Vec3,
    /// Padding for alignment.
    pub pad_position: f32,
    /// The rotation.
    pub rotation: Quat,
    /// The non-uniform scale.
    pub scale: Vec3,
    /// Padding for alignment.
    pub pad_scale: f32,
}

impl Transform {
    /// The transform that leaves every point unchanged.
    pub const IDENTITY: Self = Self::new(Vec3::ZERO, Quat::IDENTITY, Vec3::ONE);

    /// Creates a transform; the padding fields are zeroed.
    #[must_use]
    #[inline]
    pub const fn new(position: Vec3, rotation: Quat, scale: Vec3) -> Self {
        Self {
            position,
            pad_position: 0.0,
            rotation,
            scale,
            pad_scale: 0.0,
        }
    }

    /// Creates a pure translation.
    #[must_use]
    #[inline]
    pub const fn from_translation(position: Vec3) -> Self {
        Self::new(position, Quat::IDENTITY, Vec3::ONE)
    }

    /// Returns the matrix that scales, then rotates, then translates.
    ///
    /// The rotation must be a unit quaternion.
    #[must_use]
    #[inline]
    pub fn to_matrix(&self) -> Mat4 {
        Mat4::from_scale_rotation_translation(self.scale, self.rotation, self.position)
    }
}

impl Default for Transform {
    fn default() -> Self {
        Self::IDENTITY
    }
}

// ============================================================================
// Aabb
// ============================================================================

/// An axis-aligned bounding box.
/// Must be exactly 32 bytes.
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Pod, Zeroable)]
pub struct Aabb {
    /// The minimum extents.
    pub min: Vec3,
    /// Padding for alignment.
    pub pad_min: f32,
    /// The maximum extents.
    pub max: Vec3,
    /// Padding for alignment.
    pub pad_max: f32,
}

impl Aabb {
    /// Creates a box from its corners.
    ///
    /// Returns `None` when any coordinate is not finite or when `min` exceeds `max` on any
    /// axis. A box with `min == max` on an axis is valid and has zero extent there.
    #[must_use]
    #[inline]
    pub fn try_new(min: Vec3, max: Vec3) -> Option<Self> {
        let finite = min.0.is_finite() && max.0.is_finite();
        let ordered = min.x() <= max.x() && min.y() <= max.y() && min.z() <= max.z();
        (finite && ordered).then_some(Self::from_corners(min, max))
    }

    /// Creates the degenerate box that contains exactly `point`.
    ///
    /// The caller provides a finite point; use [`Aabb::try_new`] to validate untrusted input.
    #[must_use]
    #[inline]
    pub const fn from_point(point: Vec3) -> Self {
        Self::from_corners(point, point)
    }

    /// Returns the center of the box.
    #[must_use]
    #[inline]
    pub fn center(&self) -> Vec3 {
        (self.min + self.max) * 0.5
    }

    /// Returns half of the size of the box on each axis.
    #[must_use]
    #[inline]
    pub fn half_extents(&self) -> Vec3 {
        (self.max - self.min) * 0.5
    }

    /// Returns `true` when `point` lies inside the box or on its surface.
    #[must_use]
    #[inline]
    pub fn contains_point(&self, point: Vec3) -> bool {
        self.min.x() <= point.x()
            && point.x() <= self.max.x()
            && self.min.y() <= point.y()
            && point.y() <= self.max.y()
            && self.min.z() <= point.z()
            && point.z() <= self.max.z()
    }

    /// Returns `true` when the boxes overlap or touch.
    #[must_use]
    #[inline]
    pub fn intersects(&self, other: &Self) -> bool {
        self.min.x() <= other.max.x()
            && other.min.x() <= self.max.x()
            && self.min.y() <= other.max.y()
            && other.min.y() <= self.max.y()
            && self.min.z() <= other.max.z()
            && other.min.z() <= self.max.z()
    }

    /// Returns the smallest box that contains both boxes.
    #[must_use]
    #[inline]
    pub fn merge(&self, other: &Self) -> Self {
        Self::from_corners(self.min.min(other.min), self.max.max(other.max))
    }

    /// Builds a box with zeroed padding; the caller guarantees the corners are valid.
    const fn from_corners(min: Vec3, max: Vec3) -> Self {
        Self {
            min,
            pad_min: 0.0,
            max,
            pad_max: 0.0,
        }
    }
}

// ============================================================================
// Rollback (PX-0.3)
// ============================================================================

/// One-cycle rollback of PX-0.3: restores `Deref` to the backing type.
///
/// Compiled only with the `legacy-glam-deref` feature, which is off by default and off in
/// `prometheus-core`. The leak it restores is exactly what `verify:prometheus-api` bans.
#[cfg(feature = "legacy-glam-deref")]
mod legacy_glam_deref {
    use super::{Mat3, Mat4, Quat, Vec2, Vec3, Vec4};
    use core::ops::Deref;

    impl Deref for Vec2 {
        type Target = glam::Vec2;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }

    impl Deref for Vec3 {
        type Target = glam::Vec3;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }

    impl Deref for Vec4 {
        type Target = glam::Vec4;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }

    impl Deref for Quat {
        type Target = glam::Quat;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }

    impl Deref for Mat3 {
        type Target = glam::Mat3;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }

    impl Deref for Mat4 {
        type Target = glam::Mat4;

        fn deref(&self) -> &Self::Target {
            &self.0
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use core::f32::consts::{FRAC_PI_2, PI};
    use core::mem::{align_of, size_of};

    type TestResult = Result<(), Box<dyn core::error::Error>>;

    /// Tolerance for results that go through trigonometry.
    const TOLERANCE: f32 = 1.0e-5;

    fn require<T>(value: Option<T>, what: &str) -> Result<T, Box<dyn core::error::Error>> {
        value.ok_or_else(|| what.into())
    }

    fn close(left: f32, right: f32) -> bool {
        (left - right).abs() <= TOLERANCE
    }

    /// Bit pattern of a float array: exact comparison without `==` on floats (`clippy::float_cmp`).
    fn bits<const N: usize>(values: [f32; N]) -> [u32; N] {
        values.map(f32::to_bits)
    }

    // --- layout ---------------------------------------------------------------------------

    #[test]
    fn test_transform_layout() {
        assert_eq!(size_of::<Transform>(), 48);
        assert_eq!(align_of::<Transform>(), 16);
    }

    #[test]
    fn test_aabb_layout() {
        assert_eq!(size_of::<Aabb>(), 32);
    }

    #[test]
    fn test_primitive_layouts() {
        assert_eq!(size_of::<Vec2>(), 8);
        assert_eq!(size_of::<Vec3>(), 12);
        assert_eq!(size_of::<Vec4>(), 16);
        assert_eq!(size_of::<Quat>(), 16);
        assert_eq!(size_of::<Mat3>(), 36);
        assert_eq!(size_of::<Mat4>(), 64);
    }

    #[test]
    fn test_pod_safety() {
        // Assert that Pod and Zeroable are implemented correctly
        fn assert_pod<T: Pod + Zeroable>() {}
        assert_pod::<Vec2>();
        assert_pod::<Vec3>();
        assert_pod::<Vec4>();
        assert_pod::<Quat>();
        assert_pod::<Mat3>();
        assert_pod::<Mat4>();
        assert_pod::<Transform>();
        assert_pod::<Aabb>();
    }

    #[test]
    fn test_pod_bytes_follow_component_order() {
        let vector: Vec3 = bytemuck::cast([1.0_f32, 2.0, 3.0]);
        assert_eq!(vector, Vec3::new(1.0, 2.0, 3.0));
        let point = Aabb::from_point(Vec3::ONE);
        let bytes = bytemuck::bytes_of(&point);
        assert_eq!(bytes.len(), 32);
    }

    // --- vectors --------------------------------------------------------------------------

    #[test]
    fn test_vector_construction() {
        assert_eq!(bits(Vec2::new(1.0, 2.0).to_array()), bits([1.0, 2.0]));
        assert_eq!(bits(Vec3::new(1.0, 2.0, 3.0).to_array()), bits([1.0, 2.0, 3.0]));
        assert_eq!(
            bits(Vec4::new(1.0, 2.0, 3.0, 4.0).to_array()),
            bits([1.0, 2.0, 3.0, 4.0])
        );
        assert_eq!(bits(Vec3::splat(2.0).to_array()), bits([2.0; 3]));
        assert_eq!(Vec3::from_array([4.0, 5.0, 6.0]), Vec3::new(4.0, 5.0, 6.0));
        assert_eq!(Vec2::from_array([4.0, 5.0]), Vec2::new(4.0, 5.0));
        assert_eq!(Vec4::from_array([1.0, 2.0, 3.0, 4.0]), Vec4::new(1.0, 2.0, 3.0, 4.0));
        assert_eq!(bits(Vec2::splat(7.0).to_array()), bits([7.0; 2]));
        assert_eq!(bits(Vec4::splat(7.0).to_array()), bits([7.0; 4]));
        assert_eq!(Vec3::default(), Vec3::ZERO);
    }

    #[test]
    fn test_vector_constants() {
        assert_eq!(bits(Vec2::ZERO.to_array()), bits([0.0; 2]));
        assert_eq!(bits(Vec2::ONE.to_array()), bits([1.0; 2]));
        assert_eq!(bits(Vec3::ZERO.to_array()), bits([0.0; 3]));
        assert_eq!(bits(Vec3::ONE.to_array()), bits([1.0; 3]));
        assert_eq!(bits(Vec3::X.to_array()), bits([1.0, 0.0, 0.0]));
        assert_eq!(bits(Vec3::Y.to_array()), bits([0.0, 1.0, 0.0]));
        assert_eq!(bits(Vec3::Z.to_array()), bits([0.0, 0.0, 1.0]));
        assert_eq!(bits(Vec4::ZERO.to_array()), bits([0.0; 4]));
        assert_eq!(bits(Vec4::ONE.to_array()), bits([1.0; 4]));
        assert_eq!(bits(Vec4::W.to_array()), bits([0.0, 0.0, 0.0, 1.0]));
    }

    #[test]
    fn test_vector_accessors() {
        let v2 = Vec2::new(1.0, 2.0);
        assert_eq!(bits([v2.x(), v2.y()]), bits([1.0, 2.0]));
        let v3 = Vec3::new(1.0, 2.0, 3.0);
        assert_eq!(bits([v3.x(), v3.y(), v3.z()]), bits([1.0, 2.0, 3.0]));
        let v4 = Vec4::new(1.0, 2.0, 3.0, 4.0);
        assert_eq!(bits([v4.x(), v4.y(), v4.z(), v4.w()]), bits([1.0, 2.0, 3.0, 4.0]));
    }

    #[test]
    fn test_constructors_are_const() {
        const ORIGIN: Vec3 = Vec3::new(0.0, 0.0, 0.0);
        const UP: Vec3 = Vec3::Y;
        const LIFTED: Vec3 = Vec2::new(1.0, 2.0).extend(3.0);
        const AXIS_X: f32 = Vec4::new(9.0, 0.0, 0.0, 0.0).x();
        const TURN: Quat = Quat::from_xyzw(0.0, 0.0, 0.0, 1.0);
        const BASIS: Mat3 = Mat3::from_cols_array([1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]);
        const MOVED: Transform = Transform::from_translation(Vec3::X);
        const POINT: Aabb = Aabb::from_point(Vec3::ONE);
        assert_eq!(ORIGIN, Vec3::ZERO);
        assert_eq!(bits(UP.to_array()), bits([0.0, 1.0, 0.0]));
        assert_eq!(bits(LIFTED.to_array()), bits([1.0, 2.0, 3.0]));
        assert_eq!(bits([AXIS_X]), bits([9.0]));
        assert_eq!(TURN, Quat::IDENTITY);
        assert_eq!(BASIS, Mat3::IDENTITY);
        assert_eq!(MOVED.position, Vec3::X);
        assert_eq!(POINT.min, Vec3::ONE);
    }

    #[test]
    fn test_vector_products_and_lengths() {
        assert!(close(Vec2::new(3.0, 4.0).length(), 5.0));
        assert!(close(Vec3::new(2.0, 3.0, 6.0).length(), 7.0));
        assert!(close(Vec4::new(1.0, 2.0, 2.0, 4.0).length(), 5.0));
        assert!(close(Vec3::new(2.0, 3.0, 6.0).length_squared(), 49.0));
        assert!(close(Vec2::new(3.0, 4.0).length_squared(), 25.0));
        assert!(close(Vec4::ONE.length_squared(), 4.0));
        assert!(close(Vec3::new(1.0, 2.0, 3.0).dot(Vec3::new(4.0, -5.0, 6.0)), 12.0));
        assert!(close(Vec2::new(1.0, 2.0).dot(Vec2::new(3.0, 4.0)), 11.0));
        assert!(close(Vec4::new(1.0, 2.0, 3.0, 4.0).dot(Vec4::ONE), 10.0));
        assert_eq!(Vec3::X.cross(Vec3::Y), Vec3::Z);
        assert_eq!(Vec3::Y.cross(Vec3::X), -Vec3::Z);
        assert_eq!(Vec3::X.cross(Vec3::X), Vec3::ZERO);
    }

    #[test]
    fn test_vector_normalization() -> TestResult {
        let unit = require(Vec3::new(0.0, 3.0, 4.0).try_normalize(), "a 3-4-5 vector normalizes")?;
        assert!(unit.approx_eq(Vec3::new(0.0, 0.6, 0.8), TOLERANCE));
        assert!(close(unit.length(), 1.0));
        let unit2 = require(Vec2::new(0.0, -9.0).try_normalize(), "a nonzero 2D vector normalizes")?;
        assert!(unit2.approx_eq(Vec2::new(0.0, -1.0), TOLERANCE));
        let unit4 = require(
            Vec4::new(0.0, 0.0, 0.0, 5.0).try_normalize(),
            "a nonzero 4D vector normalizes",
        )?;
        assert!(unit4.approx_eq(Vec4::W, TOLERANCE));
        Ok(())
    }

    #[test]
    fn test_vector_normalization_rejects_degenerate_input() {
        assert!(Vec3::ZERO.try_normalize().is_none());
        assert!(Vec2::ZERO.try_normalize().is_none());
        assert!(Vec4::ZERO.try_normalize().is_none());
        assert!(Vec3::splat(1.0e-7).try_normalize().is_none());
        assert!(Vec3::new(f32::NAN, 0.0, 0.0).try_normalize().is_none());
        assert!(Vec3::new(f32::INFINITY, 0.0, 0.0).try_normalize().is_none());
        assert!(Vec3::splat(f32::MAX).try_normalize().is_none());
        assert!(Vec2::new(0.0, f32::NAN).try_normalize().is_none());
        assert!(Vec4::new(0.0, 0.0, 0.0, f32::NEG_INFINITY).try_normalize().is_none());
    }

    #[test]
    fn test_vector_min_max_lerp() {
        let low = Vec3::new(1.0, 5.0, 3.0);
        let high = Vec3::new(2.0, 4.0, 6.0);
        assert_eq!(low.min(high), Vec3::new(1.0, 4.0, 3.0));
        assert_eq!(low.max(high), Vec3::new(2.0, 5.0, 6.0));
        assert_eq!(Vec2::new(1.0, 5.0).min(Vec2::new(2.0, 4.0)), Vec2::new(1.0, 4.0));
        assert_eq!(
            Vec4::new(1.0, 5.0, 3.0, 0.0).max(Vec4::splat(2.0)),
            Vec4::new(2.0, 5.0, 3.0, 2.0)
        );
        assert_eq!(Vec3::ZERO.lerp(Vec3::splat(8.0), 0.25), Vec3::splat(2.0));
        assert_eq!(low.lerp(high, 0.0), low);
        assert_eq!(low.lerp(high, 1.0), high);
        assert_eq!(Vec2::ZERO.lerp(Vec2::splat(4.0), 0.5), Vec2::splat(2.0));
        assert_eq!(Vec4::ZERO.lerp(Vec4::splat(4.0), 0.5), Vec4::splat(2.0));
    }

    #[test]
    fn test_vector_approx_eq() {
        let base = Vec3::new(1.0, 2.0, 3.0);
        assert!(base.approx_eq(base, 0.0));
        assert!(base.approx_eq(Vec3::new(1.0005, 2.0, 3.0), 1.0e-3));
        assert!(!base.approx_eq(Vec3::new(1.01, 2.0, 3.0), 1.0e-3));
        assert!(!base.approx_eq(Vec3::new(f32::NAN, 2.0, 3.0), 1.0));
        assert!(Vec2::ONE.approx_eq(Vec2::new(1.0, 1.0004), 1.0e-3));
        assert!(!Vec4::ONE.approx_eq(Vec4::new(1.0, 1.0, 1.0, 2.0), 1.0e-3));
    }

    #[test]
    fn test_vector_extend_and_truncate() {
        assert_eq!(Vec2::new(1.0, 2.0).extend(3.0), Vec3::new(1.0, 2.0, 3.0));
        assert_eq!(Vec3::new(1.0, 2.0, 3.0).extend(4.0), Vec4::new(1.0, 2.0, 3.0, 4.0));
        assert_eq!(Vec3::new(1.0, 2.0, 3.0).truncate(), Vec2::new(1.0, 2.0));
        assert_eq!(Vec4::new(1.0, 2.0, 3.0, 4.0).truncate(), Vec3::new(1.0, 2.0, 3.0));
    }

    #[test]
    fn test_basic_arithmetic() {
        let v1 = Vec3::new(1.0, 2.0, 3.0);
        let v2 = Vec3::new(2.0, 3.0, 4.0);

        assert_eq!(v1 + v2, Vec3::new(3.0, 5.0, 7.0));
        assert_eq!(v2 - v1, Vec3::ONE);
        assert_eq!(v1 * 2.0, Vec3::new(2.0, 4.0, 6.0));
        assert_eq!(-v1, Vec3::new(-1.0, -2.0, -3.0));
        assert_eq!(v1 + v2 - v2, v1);

        assert_eq!(Vec2::new(1.0, 2.0) + Vec2::ONE, Vec2::new(2.0, 3.0));
        assert_eq!(Vec2::new(1.0, 2.0) - Vec2::ONE, Vec2::new(0.0, 1.0));
        assert_eq!(Vec2::new(1.0, 2.0) * 3.0, Vec2::new(3.0, 6.0));
        assert_eq!(-Vec2::ONE, Vec2::splat(-1.0));
        assert_eq!(Vec4::ONE + Vec4::ONE, Vec4::splat(2.0));
        assert_eq!(Vec4::splat(3.0) - Vec4::ONE, Vec4::splat(2.0));
        assert_eq!(Vec4::ONE * 4.0, Vec4::splat(4.0));
        assert_eq!(-Vec4::ONE, Vec4::splat(-1.0));
    }

    #[test]
    fn test_compound_assignment() {
        let mut accumulator = Vec3::ZERO;
        accumulator += Vec3::new(1.0, 2.0, 3.0);
        accumulator += Vec3::ONE;
        assert_eq!(accumulator, Vec3::new(2.0, 3.0, 4.0));
        accumulator -= Vec3::splat(2.0);
        assert_eq!(accumulator, Vec3::new(0.0, 1.0, 2.0));

        let mut planar = Vec2::ONE;
        planar += Vec2::ONE;
        planar -= Vec2::new(0.0, 1.0);
        assert_eq!(planar, Vec2::new(2.0, 1.0));

        let mut homogeneous = Vec4::ZERO;
        homogeneous += Vec4::W;
        homogeneous -= Vec4::new(1.0, 0.0, 0.0, 0.0);
        assert_eq!(homogeneous, Vec4::new(-1.0, 0.0, 0.0, 1.0));
    }

    #[test]
    fn test_algebra_matches_ieee_reference_bits() {
        // Reference computed outside the engine, one IEEE-754 binary32 operation at a time.
        // Reassociation, fused multiply-add or fast-math would change these bits.
        let a = Vec3::new(0.1, 0.2, 0.3);
        let b = Vec3::new(1.7, -2.3, 0.9);
        let combined = (a + b) * 0.37 - a.cross(b);
        assert_eq!(
            combined.to_array().map(f32::to_bits),
            [0xBE50_E560, 0xBF99_374C, 0x3F81_CAC1]
        );
        assert_eq!(a.dot(b).to_bits(), 0xBCA3_D710);
        assert_eq!(a.dot(b).to_bits(), b.dot(a).to_bits());
        assert_eq!((a + b) * 0.37 - a.cross(b), combined);
    }

    // --- quaternions ----------------------------------------------------------------------

    #[test]
    fn test_quat_basics() {
        assert_eq!(bits(Quat::IDENTITY.to_array()), bits([0.0, 0.0, 0.0, 1.0]));
        assert_eq!(Quat::default(), Quat::IDENTITY);
        assert_eq!(
            bits(Quat::from_xyzw(1.0, 2.0, 3.0, 4.0).to_array()),
            bits([1.0, 2.0, 3.0, 4.0])
        );
    }

    #[test]
    fn test_quat_axis_angle_rotation() -> TestResult {
        let quarter_turn = require(Quat::try_from_axis_angle(Vec3::Z, FRAC_PI_2), "a unit axis is valid")?;
        assert!(quarter_turn.mul_vec3(Vec3::X).approx_eq(Vec3::Y, TOLERANCE));
        assert!(quarter_turn.mul_vec3(Vec3::Y).approx_eq(-Vec3::X, TOLERANCE));
        assert!(quarter_turn.mul_vec3(Vec3::Z).approx_eq(Vec3::Z, TOLERANCE));
        // The axis is normalized before use, so its length does not matter.
        let scaled_axis = require(
            Quat::try_from_axis_angle(Vec3::Z * 5.0, FRAC_PI_2),
            "a scaled axis is valid",
        )?;
        assert!(scaled_axis.approx_eq(quarter_turn, TOLERANCE));
        assert!(Quat::IDENTITY
            .mul_vec3(Vec3::new(1.0, 2.0, 3.0))
            .approx_eq(Vec3::new(1.0, 2.0, 3.0), TOLERANCE));
        Ok(())
    }

    #[test]
    fn test_quat_axis_angle_rejects_degenerate_input() {
        assert!(Quat::try_from_axis_angle(Vec3::ZERO, 1.0).is_none());
        assert!(Quat::try_from_axis_angle(Vec3::new(f32::NAN, 0.0, 0.0), 1.0).is_none());
        assert!(Quat::try_from_axis_angle(Vec3::Z, f32::NAN).is_none());
        assert!(Quat::try_from_axis_angle(Vec3::Z, f32::INFINITY).is_none());
    }

    #[test]
    fn test_quat_composition() -> TestResult {
        let quarter_turn = require(Quat::try_from_axis_angle(Vec3::Z, FRAC_PI_2), "a unit axis is valid")?;
        let half_turn = quarter_turn * quarter_turn;
        assert!(half_turn.mul_vec3(Vec3::X).approx_eq(-Vec3::X, TOLERANCE));
        assert!((quarter_turn * Quat::IDENTITY).approx_eq(quarter_turn, TOLERANCE));
        assert!((Quat::IDENTITY * quarter_turn).approx_eq(quarter_turn, TOLERANCE));
        Ok(())
    }

    #[test]
    fn test_quat_normalization() -> TestResult {
        let unit = require(
            Quat::from_xyzw(0.0, 0.0, 0.0, 2.0).try_normalize(),
            "a nonzero quaternion normalizes",
        )?;
        assert!(unit.approx_eq(Quat::IDENTITY, TOLERANCE));
        assert!(Quat::from_xyzw(0.0, 0.0, 0.0, 0.0).try_normalize().is_none());
        assert!(Quat::from_xyzw(f32::NAN, 0.0, 0.0, 1.0).try_normalize().is_none());
        assert!(Quat::from_xyzw(0.0, f32::INFINITY, 0.0, 1.0).try_normalize().is_none());
        assert!(Quat::from_xyzw(1.0e-7, 0.0, 0.0, 0.0).try_normalize().is_none());
        Ok(())
    }

    #[test]
    fn test_quat_approx_eq_is_component_wise() {
        let q = Quat::from_xyzw(0.0, 0.0, 0.0, 1.0);
        let negated = Quat::from_xyzw(0.0, 0.0, 0.0, -1.0);
        assert!(q.approx_eq(q, 0.0));
        assert!(!q.approx_eq(negated, TOLERANCE));
    }

    // --- matrices -------------------------------------------------------------------------

    #[test]
    fn test_mat3_round_trip() {
        let columns = [1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0];
        assert_eq!(bits(Mat3::from_cols_array(columns).to_cols_array()), bits(columns));
        assert_eq!(
            bits(Mat3::IDENTITY.to_cols_array()),
            bits([1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0])
        );
        assert_eq!(Mat3::default(), Mat3::IDENTITY);
    }

    #[test]
    fn test_mat4_round_trip() {
        let columns = [
            1.0, 2.0, 3.0, 4.0, 5.0, 6.0, 7.0, 8.0, 9.0, 10.0, 11.0, 12.0, 13.0, 14.0, 15.0, 16.0,
        ];
        assert_eq!(bits(Mat4::from_cols_array(columns).to_cols_array()), bits(columns));
        let identity = Mat4::IDENTITY.to_cols_array();
        assert!(
            close(identity[0], 1.0) && close(identity[5], 1.0) && close(identity[10], 1.0) && close(identity[15], 1.0)
        );
        assert!(close(identity.iter().sum::<f32>(), 4.0));
        assert_eq!(Mat4::default(), Mat4::IDENTITY);
    }

    #[test]
    fn test_mat4_translation_scale() {
        let translation = Mat4::from_translation(Vec3::new(1.0, 2.0, 3.0));
        assert!(translation
            .transform_point3(Vec3::ZERO)
            .approx_eq(Vec3::new(1.0, 2.0, 3.0), TOLERANCE));
        // A direction ignores translation.
        assert!(translation.transform_vector3(Vec3::X).approx_eq(Vec3::X, TOLERANCE));

        let scale = Mat4::from_scale(Vec3::new(2.0, 3.0, 4.0));
        assert!(scale
            .transform_point3(Vec3::ONE)
            .approx_eq(Vec3::new(2.0, 3.0, 4.0), TOLERANCE));
        assert!(scale
            .transform_vector3(Vec3::Y)
            .approx_eq(Vec3::new(0.0, 3.0, 0.0), TOLERANCE));

        let homogeneous = translation.mul_vec4(Vec4::new(0.0, 0.0, 0.0, 1.0));
        assert!(homogeneous.approx_eq(Vec4::new(1.0, 2.0, 3.0, 1.0), TOLERANCE));
        let direction = translation.mul_vec4(Vec4::new(1.0, 0.0, 0.0, 0.0));
        assert!(direction.approx_eq(Vec4::new(1.0, 0.0, 0.0, 0.0), TOLERANCE));
    }

    #[test]
    fn test_mat4_composition_order() {
        let translate = Mat4::from_translation(Vec3::new(1.0, 0.0, 0.0));
        let scale = Mat4::from_scale(Vec3::splat(2.0));
        // `translate * scale` scales first, then translates.
        let composed = translate * scale;
        assert!(composed
            .transform_point3(Vec3::ONE)
            .approx_eq(Vec3::new(3.0, 2.0, 2.0), TOLERANCE));
        let reversed = scale * translate;
        assert!(reversed
            .transform_point3(Vec3::ONE)
            .approx_eq(Vec3::new(4.0, 2.0, 2.0), TOLERANCE));
        assert!((Mat4::IDENTITY * composed).approx_eq(composed, TOLERANCE));
        assert!(!composed.approx_eq(reversed, TOLERANCE));
    }

    #[test]
    fn test_mat4_scale_rotation_translation() -> TestResult {
        let quarter_turn = require(Quat::try_from_axis_angle(Vec3::Z, FRAC_PI_2), "a unit axis is valid")?;
        let matrix = Mat4::from_scale_rotation_translation(Vec3::splat(2.0), quarter_turn, Vec3::new(1.0, 0.0, 0.0));
        // Scale (1,0,0) to (2,0,0), rotate to (0,2,0), translate to (1,2,0).
        assert!(matrix
            .transform_point3(Vec3::X)
            .approx_eq(Vec3::new(1.0, 2.0, 0.0), TOLERANCE));
        let transform = Transform::new(Vec3::new(1.0, 0.0, 0.0), quarter_turn, Vec3::splat(2.0));
        assert!(transform.to_matrix().approx_eq(matrix, 0.0));
        Ok(())
    }

    #[test]
    fn test_look_at_rh() -> TestResult {
        let eye = Vec3::new(0.0, 0.0, 5.0);
        let view = require(Mat4::look_at_rh(eye, Vec3::ZERO, Vec3::Y), "a valid view")?;
        // A right-handed camera looks down -Z, so the target sits 5 units in front of it.
        assert!(view
            .transform_point3(Vec3::ZERO)
            .approx_eq(Vec3::new(0.0, 0.0, -5.0), TOLERANCE));
        assert!(view.transform_point3(eye).approx_eq(Vec3::ZERO, TOLERANCE));
        // The up vector does not need to be unit length.
        let unnormalized = require(
            Mat4::look_at_rh(eye, Vec3::ZERO, Vec3::Y * 9.0),
            "an unnormalized up is valid",
        )?;
        assert!(unnormalized.approx_eq(view, TOLERANCE));
        Ok(())
    }

    #[test]
    fn test_look_at_rh_rejects_degenerate_input() {
        let eye = Vec3::new(0.0, 0.0, 5.0);
        assert!(Mat4::look_at_rh(eye, eye, Vec3::Y).is_none());
        assert!(Mat4::look_at_rh(eye, Vec3::ZERO, Vec3::ZERO).is_none());
        // `up` parallel and anti-parallel to the viewing direction.
        assert!(Mat4::look_at_rh(eye, Vec3::ZERO, Vec3::Z).is_none());
        assert!(Mat4::look_at_rh(eye, Vec3::ZERO, -Vec3::Z).is_none());
        assert!(Mat4::look_at_rh(Vec3::new(f32::NAN, 0.0, 0.0), Vec3::ZERO, Vec3::Y).is_none());
        assert!(Mat4::look_at_rh(eye, Vec3::new(0.0, f32::INFINITY, 0.0), Vec3::Y).is_none());
        assert!(Mat4::look_at_rh(eye, Vec3::ZERO, Vec3::new(0.0, f32::NAN, 0.0)).is_none());
    }

    #[test]
    fn test_perspective_rh() -> TestResult {
        let near = 0.1;
        let far = 100.0;
        let projection = require(Mat4::perspective_rh(FRAC_PI_2, 1.0, near, far), "a valid projection")?;
        let elements = projection.to_cols_array();
        assert!(close(elements[0], 1.0));
        assert!(close(elements[5], 1.0));
        // Depth range is 0..=1: the near plane maps to 0 and the far plane to 1.
        let on_near = projection.mul_vec4(Vec4::new(0.0, 0.0, -near, 1.0));
        let on_far = projection.mul_vec4(Vec4::new(0.0, 0.0, -far, 1.0));
        assert!((on_near.z() / on_near.w()).abs() <= 1.0e-4);
        assert!((on_far.z() / on_far.w() - 1.0).abs() <= 1.0e-4);
        // A wider aspect ratio narrows the horizontal scale.
        let wide = require(Mat4::perspective_rh(FRAC_PI_2, 2.0, near, far), "a wide projection")?;
        assert!(close(wide.to_cols_array()[0], 0.5));
        Ok(())
    }

    #[test]
    fn test_perspective_rh_rejects_degenerate_input() {
        assert!(Mat4::perspective_rh(0.0, 1.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(-1.0, 1.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(PI, 1.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(f32::NAN, 1.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 0.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, -1.0, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, f32::NAN, 0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, 0.0, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, -0.1, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, f32::NAN, 100.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, 1.0, 1.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, 10.0, 1.0).is_none());
        assert!(Mat4::perspective_rh(FRAC_PI_2, 1.0, 0.1, f32::INFINITY).is_none());
        // The horizontal scale overflows to infinity, so the matrix is not finite.
        assert!(Mat4::perspective_rh(FRAC_PI_2, f32::from_bits(1), 0.1, 100.0).is_none());
    }

    // --- transform ------------------------------------------------------------------------

    #[test]
    fn test_transform_construction() {
        assert_eq!(Transform::default(), Transform::IDENTITY);
        let transform = Transform::new(Vec3::new(1.0, 2.0, 3.0), Quat::IDENTITY, Vec3::splat(2.0));
        assert_eq!(transform.position, Vec3::new(1.0, 2.0, 3.0));
        assert_eq!(transform.rotation, Quat::IDENTITY);
        assert_eq!(transform.scale, Vec3::splat(2.0));
        assert_eq!([transform.pad_position, transform.pad_scale].map(f32::to_bits), [0, 0]);
        let moved = Transform::from_translation(Vec3::new(4.0, 5.0, 6.0));
        assert_eq!(moved.scale, Vec3::ONE);
        assert_eq!(moved.rotation, Quat::IDENTITY);
    }

    #[test]
    fn test_transform_to_matrix() {
        assert!(Transform::IDENTITY.to_matrix().approx_eq(Mat4::IDENTITY, TOLERANCE));
        let moved = Transform::from_translation(Vec3::new(4.0, 5.0, 6.0));
        assert!(moved
            .to_matrix()
            .transform_point3(Vec3::ZERO)
            .approx_eq(Vec3::new(4.0, 5.0, 6.0), TOLERANCE));
    }

    // --- bounding box ---------------------------------------------------------------------

    #[test]
    fn test_aabb_try_new() -> TestResult {
        let aabb = require(
            Aabb::try_new(Vec3::new(-1.0, -2.0, -3.0), Vec3::new(1.0, 2.0, 3.0)),
            "a valid box",
        )?;
        assert_eq!(aabb.min, Vec3::new(-1.0, -2.0, -3.0));
        assert_eq!(aabb.max, Vec3::new(1.0, 2.0, 3.0));
        assert_eq!([aabb.pad_min, aabb.pad_max].map(f32::to_bits), [0, 0]);
        // A box with zero extent is valid.
        assert!(Aabb::try_new(Vec3::ONE, Vec3::ONE).is_some());
        Ok(())
    }

    #[test]
    fn test_aabb_try_new_rejects_invalid_bounds() {
        assert!(Aabb::try_new(Vec3::new(2.0, 0.0, 0.0), Vec3::new(1.0, 1.0, 1.0)).is_none());
        assert!(Aabb::try_new(Vec3::new(0.0, 2.0, 0.0), Vec3::new(1.0, 1.0, 1.0)).is_none());
        assert!(Aabb::try_new(Vec3::new(0.0, 0.0, 2.0), Vec3::new(1.0, 1.0, 1.0)).is_none());
        assert!(Aabb::try_new(Vec3::new(f32::NAN, 0.0, 0.0), Vec3::ONE).is_none());
        assert!(Aabb::try_new(Vec3::ZERO, Vec3::new(1.0, f32::NAN, 1.0)).is_none());
        assert!(Aabb::try_new(Vec3::splat(f32::NEG_INFINITY), Vec3::ONE).is_none());
        assert!(Aabb::try_new(Vec3::ZERO, Vec3::splat(f32::INFINITY)).is_none());
    }

    #[test]
    fn test_aabb_measures() -> TestResult {
        let aabb = require(
            Aabb::try_new(Vec3::new(0.0, 0.0, 0.0), Vec3::new(2.0, 4.0, 6.0)),
            "a valid box",
        )?;
        assert_eq!(aabb.center(), Vec3::new(1.0, 2.0, 3.0));
        assert_eq!(aabb.half_extents(), Vec3::new(1.0, 2.0, 3.0));
        let point = Aabb::from_point(Vec3::new(1.0, 2.0, 3.0));
        assert_eq!(point.center(), Vec3::new(1.0, 2.0, 3.0));
        assert_eq!(point.half_extents(), Vec3::ZERO);
        Ok(())
    }

    #[test]
    fn test_aabb_contains_point() -> TestResult {
        let aabb = require(Aabb::try_new(Vec3::ZERO, Vec3::ONE), "a valid box")?;
        assert!(aabb.contains_point(Vec3::splat(0.5)));
        // Faces and corners are inside.
        assert!(aabb.contains_point(Vec3::ZERO));
        assert!(aabb.contains_point(Vec3::ONE));
        assert!(aabb.contains_point(Vec3::new(1.0, 0.5, 0.0)));
        assert!(!aabb.contains_point(Vec3::new(1.5, 0.5, 0.5)));
        assert!(!aabb.contains_point(Vec3::new(0.5, -0.5, 0.5)));
        assert!(!aabb.contains_point(Vec3::new(0.5, 0.5, 2.0)));
        assert!(!aabb.contains_point(Vec3::new(f32::NAN, 0.5, 0.5)));
        Ok(())
    }

    #[test]
    fn test_aabb_intersects() -> TestResult {
        let unit = require(Aabb::try_new(Vec3::ZERO, Vec3::ONE), "a valid box")?;
        let overlapping = require(Aabb::try_new(Vec3::splat(0.5), Vec3::splat(2.0)), "a valid box")?;
        let touching = require(
            Aabb::try_new(Vec3::new(1.0, 0.0, 0.0), Vec3::new(2.0, 1.0, 1.0)),
            "a valid box",
        )?;
        let apart_x = require(
            Aabb::try_new(Vec3::new(2.0, 0.0, 0.0), Vec3::new(3.0, 1.0, 1.0)),
            "a valid box",
        )?;
        let apart_y = require(
            Aabb::try_new(Vec3::new(0.0, 2.0, 0.0), Vec3::new(1.0, 3.0, 1.0)),
            "a valid box",
        )?;
        let apart_z = require(
            Aabb::try_new(Vec3::new(0.0, 0.0, 2.0), Vec3::new(1.0, 1.0, 3.0)),
            "a valid box",
        )?;
        assert!(unit.intersects(&unit));
        assert!(unit.intersects(&overlapping));
        assert!(overlapping.intersects(&unit));
        assert!(unit.intersects(&touching));
        assert!(!unit.intersects(&apart_x));
        assert!(!apart_x.intersects(&unit));
        assert!(!unit.intersects(&apart_y));
        assert!(!unit.intersects(&apart_z));
        Ok(())
    }

    #[test]
    fn test_aabb_merge() -> TestResult {
        let left = require(
            Aabb::try_new(Vec3::new(-1.0, 0.0, 0.0), Vec3::new(0.0, 1.0, 1.0)),
            "a valid box",
        )?;
        let right = require(
            Aabb::try_new(Vec3::new(2.0, -3.0, 0.5), Vec3::new(3.0, 0.5, 4.0)),
            "a valid box",
        )?;
        let merged = left.merge(&right);
        assert_eq!(merged.min, Vec3::new(-1.0, -3.0, 0.0));
        assert_eq!(merged.max, Vec3::new(3.0, 1.0, 4.0));
        assert_eq!([merged.pad_min, merged.pad_max].map(f32::to_bits), [0, 0]);
        assert_eq!(left.merge(&right), right.merge(&left));
        assert_eq!(left.merge(&left), left);
        Ok(())
    }
}

#[cfg(all(test, feature = "legacy-glam-deref"))]
mod legacy_tests {
    use super::*;

    #[test]
    fn deref_restores_the_backing_type_only_under_the_feature() {
        let vector = Vec3::new(1.0, 2.0, 3.0);
        let backing: &glam::Vec3 = &vector;
        assert_eq!(
            backing.to_array().map(f32::to_bits),
            [1.0_f32, 2.0, 3.0].map(f32::to_bits)
        );
        assert_eq!(Mat4::IDENTITY.determinant().to_bits(), 1.0_f32.to_bits());
    }
}
