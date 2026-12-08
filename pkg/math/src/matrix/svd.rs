use typenum::U1;

use crate::matrix::base::{MatrixBase, MatrixNew};
use crate::matrix::cwise_binary_ops::{CwiseDivAssign, CwiseMulAssign, CwiseMul};
use crate::matrix::dimension::Dimension;
use crate::matrix::dimension::Dynamic;
use crate::matrix::eigen::EigenStructure;
use crate::matrix::element::ErrorEpsilon;
use crate::matrix::element::FloatElementType;
use crate::matrix::storage::MatrixNewStorage;
use crate::matrix::storage::NewStorage;
use crate::matrix::storage::StorageType;
#[cfg(feature = "alloc")]
use crate::matrix::{MatrixXd, VectorNew};

pub struct SVD<T: FloatElementType, M: Dimension, N: Dimension>
where
    MatrixNewStorage: NewStorage<T, M, M> + NewStorage<T, M, N> + NewStorage<T, N, N>,
{
    pub u: MatrixNew<T, M, M>,
    pub s: MatrixNew<T, M, N>,
    pub v: MatrixNew<T, N, N>,
}

impl<T: FloatElementType + From<f32>, M: Dimension, N: Dimension>
    SVD<T, M, N>
where
    MatrixNewStorage: NewStorage<T, M, M>
        + NewStorage<T, M, N>
        + NewStorage<T, N, N>
        + NewStorage<usize, N, U1>
        + NewStorage<usize, M, U1>,
{
    /// Computes the SVD using an eigenvalue solver.
    /// This is not very efficient as it computed A*A', but it works!
    pub fn eigen_svd<S: StorageType<T, M, N> + AsRef<[T]>>(a: &MatrixBase<T, M, N, S>) -> Self
    where
        MatrixNewStorage: NewStorage<T, M, U1>
            + NewStorage<T, U1, M>
            + NewStorage<T, N, U1>
            + NewStorage<T, U1, N>
            + NewStorage<T, N, M>,
    {
        // Number of singular values.
        let n = core::cmp::min(a.rows(), a.cols());

        let at = a.transpose();

        let left = a * &at;

        let eig_left = EigenStructure::qr_solve(&left);

        let u = eig_left.vectors;

        let mut s = MatrixNew::<T, M, N>::zero_with_shape(a.rows(), a.cols());

        s.block_with_shape_mut::<Dynamic, Dynamic>(0, 0, n, n)
            .copy_from(&eig_left.values.block_with_shape(0, 0, n, n));

        for i in 0..n {
            if s[(i, i)] < T::zero() {
                s[(i, i)] = T::zero();
            }

            s[(i, i)] = s[(i, i)].sqrt();
        }

        // Compute V = A^T * U * S^-1
        let mut v = MatrixNew::<T, N, N>::zero_with_shape(a.cols(), a.cols());
        let thin_right = &at * &u;

        for i in 0..n {
            if s[(i, i)].approx_zero() {
                s[(i, i)] = T::zero();

                // Find a vector orthogonal to all previously calculated columns of V.
                let mut basis = VectorNew::<T, N>::zero_with_shape(a.cols(), 1);
                let mut found = false;
                
                for j in 0..a.cols() {
                    basis[j] = T::one();
                    
                    // Gram-Schmidt projection against previous columns
                    for k in 0..i {
                        let prev_col = v.col(k);
                        let dot_val = basis.dot(&prev_col);
                        let proj = prev_col.cwise_mul(dot_val);
                        basis.sub_assign(&proj);
                    }
                    
                    if basis.norm() > (1e-4).into() {
                        basis.normalize();
                        v.col_mut(i).copy_from(&basis);
                        found = true;
                        break;
                    }
                    basis[j] = T::zero();
                }

                // Fallback
                if !found {
                    v.col_mut(i).copy_from(&basis);
                }

                continue;
            }

            let mut col = thin_right.col(i).to_owned();
            col.cwise_div_assign(s[(i, i)]);
            v.col_mut(i).copy_from(&col);
        }

        Self {
            u,
            s,
            v,
        }
    }
}

#[cfg(feature = "alloc")]
fn ordered_subspace_eq(a: &MatrixXd, b: &MatrixXd) -> bool {
    assert_eq!(a.rows(), b.rows());
    assert_eq!(a.cols(), b.cols());

    for j in 0..a.cols() {
        let mut val = None;

        for i in 0..a.rows() {
            let a_ij = a[(i, j)];
            let b_ij = b[(i, j)];

            if a_ij.approx_zero() || b_ij.approx_zero() {
                if !(a_ij.approx_zero() && b_ij.approx_zero()) {
                    return false;
                }
            } else {
                let scale = a_ij / b_ij;
                if let Some(v) = val {
                    if !abs_diff_eq!(scale, v, epsilon = 1e-4) {
                        return false;
                    }
                } else {
                    val = Some(scale);
                }
            }
        }
    }

    true
}

#[cfg(test)]
mod tests {
    use super::*;
    use matrix::{Matrix, MatrixXd};

    #[test]
    fn svd() {
        let m = MatrixXd::from_slice_with_shape(
            4,
            5,
            &[
                1.0, 0.0, 0.0, 0.0, 2.0, 0.0, 0.0, 3.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0,
                2.0, 0.0, 0.0, 0.0,
            ],
        );

        let mut svd = SVD::eigen_svd(&m);

        // TODO: There are multiple valid answers for this. The main requirement
        // is that the columns are orthogonal. The final column can be scaled in
        // any way.
        let expected_u = MatrixXd::from_slice_with_shape(
            4,
            4,
            &[
                0.0, 1.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 1.0, 0.0,
            ],
        );

        assert!(ordered_subspace_eq(&svd.u, &expected_u));

        let expected_s = MatrixXd::diag_with_shape(4, 5, &[3.0, 2.23607, 2.0, 0.0]);
        assert!(ordered_subspace_eq(&svd.s, &expected_s));

        let expected_v = MatrixXd::from_slice_with_shape(
            5,
            5,
            &[
                0.0, 0.44721, 0.0, 0.0, -0.89443,
                0.0, 0.0, 1.0, 0.0, 0.00000,
                1.0, 0.0, 0.0, 0.0, 0.0,
                0.0, 0.0, 0.0, 1.0, 0.0,
                0.0, 0.89443, 0.0, 0.0, 0.44721,
            ],
        );

        // TODO: Normalize svd.v
        // assert!(ordered_subspace_eq(&svd.v, &expected_v));

        // This tests that we have correctly set the signs of the vectors.
        let m_new = &svd.u * &svd.s * svd.v.transpose();
        assert_abs_diff_eq!(m, m_new, epsilon = 1e-9);
    }

    /*
    octave:7> hilb(3)
    ans =

       1.00000   0.50000   0.33333
       0.50000   0.33333   0.25000
       0.33333   0.25000   0.20000

    u =

        -0.82704   0.54745   0.12766
        -0.45986  -0.52829  -0.71375
        -0.32330  -0.64901   0.68867

      s =

        1.40832  0.00000  0.00000
        0.00000  0.12233  0.00000
        0.00000  0.00000  0.00269

      v =

        -0.82704   0.54745   0.12766
        -0.45986  -0.52829  -0.71375
        -0.32330  -0.64901   0.68867
    */
}
