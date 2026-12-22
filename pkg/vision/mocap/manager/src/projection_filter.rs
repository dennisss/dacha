use std::f64::consts::PI;

use mocap_proto::mocap::*;
use vision::*;
use math::matrix::vec2d;

/// Assuming that a blob is a 2d projection of a near perfect 3d sphere, this
/// checks that the shape of the blob is correct.
/// 
/// Specifically:
/// - Spheres project into a perfect pinhole camera as an ellipsis
/// - The orientation of the ellipsis will be aligned with the vector to the
///   optical center (stretched away from center).
/// - The ratio between the ellipsis radii is also predictable and gets larger
///   further away from the optical center.
/// - This also gets extra complicated due to camera distortion since distortion
///   is very non-linear and means that the ideal ellipises in the projection will
///   technically become non-elliptical in the final image.
///   - Our current assumption of that the blobs are fairly small so the distortion
///     can be linearly approximated as locally squishing one ellipsis into another.
///     (using a first order derivative)
///
/// Returns true if the projection is good.
///
/// Note: radius_a should always be larger than radius_b
/// (the angle is the angle of radius_a relative to +x axis)
pub fn filter_sphere_projection(blob: &Blob, config: &SphereProjectionFilter, intrinsics: &CameraIntrinsicsModel) -> bool {
    // This should always be >= 1.0
    let actual_radius_ratio = (blob.radius_a() / blob.radius_b()) as f64;

    let pt = vec2d(blob.x() as f64, blob.y() as f64);

    let pt_norm = intrinsics.unproject_point(&pt);
    let r2 = pt_norm.norm_squared(); // radius squared
    let r4 = r2 * r2;

    // Expected radius ratio of the ellipsis under just perspective projection.
    // (this is the ratio of the radial to tangential axes)
    let perspective_ratio = (1.0 + r2).sqrt();

    // Final radius ratio that we'd expect (with radial distortion applied)
    let mut expected_ratio = {
        /*
        Distortion is applied to raw 2d points as follows:
            'distorted_pos = pos * (1 + k1 * r^2 + k2 * r^4)'
        
        The easiest way to thing about it is that instead of having an (x,y) position,
        the points are in polar coordinates like '(r, angle)'
        */
        
        // How much the ellipsis will stretch in the tangential direction due
        // to distortion.
        //
        // when 'pos' is the 'angular' component, this is 'd(distorted_pos)/d(pos)'
        let d_tangential = 1.0 + intrinsics.k1 * r2 + intrinsics.k2 * r4;

        // How much the ellipsis will stretch in the radial direction due to
        // distortion
        //
        // when 'pos' is 'r',
        //     distorted_r =  r * (1 * k1 + r^2 + k2 * r^4)
        //     d(distorted_r)/d(r) = 1 + 3 k1 r^2 + 5 * k2 r^4
        let d_radial = 1.0 + 3.0 * intrinsics.k1 * r2 + 5.0 * intrinsics.k2 * r4;

        if d_tangential <= 0.0 || d_radial <= 0.0 {
            return false;
        }

        perspective_ratio * (d_radial / d_tangential)        
    };

    // Normalize the expected ratio to be 'longer / shorter'
    let mut flipped = false;
    if expected_ratio < 1.0 {
        expected_ratio = 1.0 / expected_ratio;
        flipped = true;
    }

    let mut error_ratio = actual_radius_ratio / expected_ratio;
    if error_ratio < 1.0 {
        error_ratio = 1.0 / error_ratio;
    }

    if error_ratio > config.max_normalized_radius_ratio() {
        return false;
    }

    // Check the orientation is correct.
    if actual_radius_ratio > config.min_angle_check_radius_ratio() &&
        expected_ratio > config.min_angle_check_radius_ratio() {
        let mut expected_angle = pt_norm.y().atan2(pt_norm.x());
        
        // Heavy distortion may squish the ellipsis to be more tangentially
        // than radially long. 
        if flipped {
            expected_angle += PI / 2.0;
        }

        let blob_angle = blob.angle() as f64;

        // Ellipses are symmetric every 180 degrees so normalize the angle
        // and take closest diff (<= 90 degrees).
        let mut angle_diff = (blob_angle - expected_angle).abs() % PI;
        if angle_diff > PI / 2.0 {
            angle_diff = PI - angle_diff;
        }

        let max_angle_error_rad = config.max_angle_error_degrees() as f64 * (PI / 180.0);
        
        if angle_diff > max_angle_error_rad {
            return false;
        }
    }

    true
}