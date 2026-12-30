use math::matrix::Vector3d;


// TODO: Ideally we should ensure that the 'dt' passed to this never changes.
pub struct AlphaBetaEstimator3D {
    x: Vector3d,
    v: Vector3d,
    alpha: f64,
    beta: f64,
    max_speed: f64,
    last_dt: Option<f64>,
}

impl AlphaBetaEstimator3D {
    pub fn new(initial_position: &Vector3d, alpha: f64, beta: f64, max_speed: f64) -> Self {
        Self {
            x: initial_position.clone(),
            v: Vector3d::zero(),
            alpha,
            beta,
            max_speed,
            last_dt: None,
        }
    }

    pub fn x(&self) -> &Vector3d {
        &self.x
    }

    /// Updates the state of the estimator to the predicted position at time 't + dt'.
    /// (assuming the estimator was previously at time 't')
    ///
    /// Returns the predicted position.
    pub fn predict(&mut self, dt: f64) -> Vector3d {
        self.last_dt = Some(dt);
        self.x += self.v.clone() * dt;
        self.x.clone()
    }

    pub fn update(&mut self, observed_position: &Vector3d) {
        let r = observed_position - &self.x;
        self.x += r.clone() * self.alpha;

        // No prediction since the last update so nothing is known about the speed.
        let dt = match self.last_dt.take() {
            Some(v) if v > 0.0 => v,
            _ => return
        };

        self.v += r * (self.beta / dt);

        let speed = self.v.norm().abs();
        if speed.abs() > self.max_speed {
            self.v *= self.max_speed / speed;
        }
    }
}

#[cfg(test)]
mod tests {
    use math::matrix::vec3d;

    use super::*;

    #[test]
    fn second_update_replaces_the_position() {
        let mut estimator = AlphaBetaEstimator3D::new(&vec3d(0.0, 0.0, 0.0), 1.0, 0.6, 5.0);
        estimator.predict(0.01);
        estimator.update(&vec3d(0.02, 0.0, 0.0));
        estimator.update(&vec3d(0.01, 0.0, 0.0));
        assert!((estimator.x() - vec3d(0.01, 0.0, 0.0)).norm() < 1e-9);
    }
}
