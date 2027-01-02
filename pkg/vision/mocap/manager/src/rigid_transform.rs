use math::matrix::{Matrix3d, Vector3d, MatrixXd};


/// Computes a rotation/translation transformation such that
/// 'output_point = R*input_point + translation'. 
///
/// See Horn, "Closed-form solution of absolute orientation using unit quaternions".
///
/// TODO: Have some fast method for 3 points.
pub fn find_rigid_transform(
    input_points: &[Vector3d],
    output_points: &[Vector3d],
    weights: &[f64]
) -> (Matrix3d, Vector3d) {
    let input_center = centroid(input_points, weights);
    let output_center = centroid(output_points, weights);

    let n = input_points.len();
    let mut input_mat = MatrixXd::zero_with_shape(n, 3);
    let mut output_mat = MatrixXd::zero_with_shape(n, 3);

    for i in 0..n {
        let w = if i < weights.len() { weights[i] } else { 1.0 };
        input_mat.row_mut(i).copy_from_slice(&((&input_points[i] - &input_center) * w).as_ref());
        output_mat.row_mut(i).copy_from_slice(&((&output_points[i] - &output_center) * w).as_ref());
    }

    let covar = input_mat.as_transpose() * output_mat;

    // Horn's method: the best rotation is the quaternion given by the eigenvector
    // with the largest eigenvalue of this matrix. Unlike a solution based on the
    // singular vectors of 'covar', this is always a proper rotation and is also well
    // defined for 3 points (where the smallest singular value is zero).
    let c = |i: usize, j: usize| covar[(i, j)];
    let q = largest_eigenvector([
        [c(0, 0) + c(1, 1) + c(2, 2), c(1, 2) - c(2, 1), c(2, 0) - c(0, 2), c(0, 1) - c(1, 0)],
        [c(1, 2) - c(2, 1), c(0, 0) - c(1, 1) - c(2, 2), c(0, 1) + c(1, 0), c(2, 0) + c(0, 2)],
        [c(2, 0) - c(0, 2), c(0, 1) + c(1, 0), c(1, 1) - c(0, 0) - c(2, 2), c(1, 2) + c(2, 1)],
        [c(0, 1) - c(1, 0), c(2, 0) + c(0, 2), c(1, 2) + c(2, 1), c(2, 2) - c(0, 0) - c(1, 1)],
    ]);

    let [w, x, y, z] = q;
    let mut r3x3 = Matrix3d::zero();
    r3x3.copy_from_slice(&[
        1. - 2. * (y * y + z * z), 2. * (x * y - w * z), 2. * (x * z + w * y),
        2. * (x * y + w * z), 1. - 2. * (x * x + z * z), 2. * (y * z - w * x),
        2. * (x * z - w * y), 2. * (y * z + w * x), 1. - 2. * (x * x + y * y),
    ]);

    let t = output_center + (&r3x3 * input_center * -1.0);

    (r3x3, t)
}

/// Finds the normalized eigenvector with the largest eigenvalue of a symmetric matrix
/// using the Jacobi eigenvalue algorithm.
fn largest_eigenvector(mut a: [[f64; 4]; 4]) -> [f64; 4] {
    let mut v = [[0.0; 4]; 4];
    for i in 0..4 {
        v[i][i] = 1.0;
    }

    // This normally converges in well under 10 sweeps.
    for _ in 0..30 {
        let mut changed = false;

        for p in 0..4 {
            for q in (p + 1)..4 {
                // Stop once the value has no impact on the diagonal anymore.
                if a[p][q].abs() <= 1e-17 * (a[p][p].abs() + a[q][q].abs()) {
                    continue;
                }
                changed = true;

                let theta = (a[q][q] - a[p][p]) / (2.0 * a[p][q]);
                let t = theta.signum() / (theta.abs() + (theta * theta + 1.0).sqrt());
                let c = 1.0 / (t * t + 1.0).sqrt();
                let s = t * c;

                for k in 0..4 {
                    let (kp, kq) = (a[k][p], a[k][q]);
                    a[k][p] = c * kp - s * kq;
                    a[k][q] = s * kp + c * kq;
                }
                for k in 0..4 {
                    let (pk, qk) = (a[p][k], a[q][k]);
                    a[p][k] = c * pk - s * qk;
                    a[q][k] = s * pk + c * qk;
                }
                for k in 0..4 {
                    let (kp, kq) = (v[k][p], v[k][q]);
                    v[k][p] = c * kp - s * kq;
                    v[k][q] = s * kp + c * kq;
                }
            }
        }

        if !changed {
            break;
        }
    }

    let mut best = 0;
    for i in 1..4 {
        if a[i][i] > a[best][best] {
            best = i;
        }
    }

    let norm = (0..4).map(|k| v[k][best] * v[k][best]).sum::<f64>().sqrt();
    [v[0][best] / norm, v[1][best] / norm, v[2][best] / norm, v[3][best] / norm]
}


fn centroid(points: &[Vector3d], weights: &[f64]) -> Vector3d {
    let mut sum = Vector3d::zero();
    let mut weight_sum = 0.0;
    for (i, pt) in points.iter().enumerate() {
        let w = if i < weights.len() { weights[i] } else { 1.0 };

        sum += pt.clone() * w;
        weight_sum += w;
    }

    sum /= weight_sum;
    sum
}


#[cfg(test)]
mod tests {

    use super::*;

    use math::matrix::vec3d;
    use math::matrix::axis_angle::from_axis_angle;

    #[test]
    fn works() {
        // This is a test case where r_det is < 0 so needs to be flipped.

        let input_points = vec![
            vec3d(0.1562589618242893, 0.05000366187520844, -0.000011452674713046108), vec3d(0.031222561370267413, -0.15001454644049908, 0.000003531063835088848), vec3d(-0.21874464991354822, 0.05000977880022214, -0.000004037655559359085), vec3d(0.031263126718991466, 0.0500011057650685, 0.000011959266437316347)
        ];

        let output_points = vec![
            vec3d(0.12494343307093686, 0.002370286525580113, 0.003021383519939095), vec3d(0.003772910448230819, -0.19995211985693978, 0.0030230234512506893), vec3d(-0.24994749436491168, -0.004728401913479398, 0.0030015366018398618), vec3d(-0.0000014224427236299227, -0.00002994383347936077, 0.0029897244639278666)
        ];

        let (r, t) = find_rigid_transform(&input_points, &output_points, &[]);

        // println!("")


    }

    fn max_residual(input: &[Vector3d], output: &[Vector3d]) -> f64 {
        let (r, t) = find_rigid_transform(input, output, &[]);
        assert!((r.determinant() - 1.0).abs() < 1e-9);
        input.iter().zip(output).map(|(a, b)| (&r * a + &t - b).norm()).fold(0.0, f64::max)
    }

    /// Recorded from a real body with 2 of its 5 markers hidden. This used to end
    /// up with an error of over 5mm.
    #[test]
    fn three_recorded_points() {
        let input = vec![
            vec3d(0.1494251, 0.0580966, -0.0367429),
            vec3d(0.0124046, 0.0800649, -0.0000371),
            vec3d(-0.140492, 0.0827434, -0.0034989)
        ];
        let output = vec![
            vec3d(0.0704, -0.0913, 0.2216), vec3d(0.0511, -0.2281, 0.2602), vec3d(0.0484, -0.3811, 0.2576)
        ];
        assert!(max_residual(&input, &output) < 0.0005);
    }

    #[test]
    fn three_to_five_points_in_any_orientation() {
        let body = [
            vec3d(0.1494251, 0.0580966, -0.0367429), vec3d(0.0124046, 0.0800649, -0.0000371),
            vec3d(-0.140492, 0.0827434, -0.0034989), vec3d(0.1012463, -0.1116112, 0.0116479),
            vec3d(-0.122584, -0.1092936, 0.028631)
        ];

        for mask in 0..32u32 {
            if mask.count_ones() < 3 {
                continue;
            }

            let input = (0..5).filter(|i| mask & (1 << i) != 0).map(|i| body[i].clone()).collect::<Vec<_>>();
            for k in 0..500 {
                let k = k as f64;
                let rotation = vec3d((k * 0.37).sin() * 2.0, (k * 0.71).cos() * 2.0, (k * 1.13).sin() * 2.0);
                let r = from_axis_angle(&rotation);
                let output = input.iter().enumerate().map(|(i, p)| {
                    // Up to 0.1mm of noise per axis.
                    let n = k * 7.0 + (i as f64) * 13.0;
                    &r * p + vec3d(0.3, -0.2, 0.25) + vec3d(n.sin(), (n * 1.7).sin(), (n * 2.3).sin()) * 0.0001
                }).collect::<Vec<_>>();

                let error = max_residual(&input, &output);
                assert!(error < 0.0005, "mask {:05b}, step {}: {}", mask, k, error);
            }
        }
    }
}
