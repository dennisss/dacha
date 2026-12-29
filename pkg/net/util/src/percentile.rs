use std::collections::VecDeque;

use net_proto::net::*;


/// Given a stream of input values, this maintains a sliding window of recent values
/// in order to compute a percentile based threshold for the values.
pub struct PercentileFilter {
    config: PercentileFilterConfig,

    /// Input values sorted by insertion time.
    values: VecDeque<f32>
}

impl PercentileFilter {
    pub fn new(config: PercentileFilterConfig) -> Self {
        Self {
            config,
            values: Default::default()
        }
    }

    pub fn config(&self) -> &PercentileFilterConfig {
        &self.config
    }

    pub fn insert(&mut self, value: f32) {
        if self.config.window_size() == 0 {
            return;
        }

        while self.values.len() >= self.config.window_size() as usize {
            self.values.pop_front();
        }

        self.values.push_back(value);
    }

    pub fn get(&self) -> f32 {
        if self.values.len() < self.config.min_window_size() as usize || self.config.window_size() == 0 {
            return self.config.max_value();
        }

        let mut values = self.values.iter().cloned().collect::<Vec<_>>();
        values.sort_by(|a, b| a.partial_cmp(&b).unwrap());

        let idx = ((values.len() as f32) * self.config.percentile()) as usize;
    
        let percentile_value = values[idx] + self.config.slack();

        percentile_value.min(self.config.max_value())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn works() {
        let mut config = PercentileFilterConfig::default();
        protobuf::text::parse_text_proto(r#"
            max_value: 100
            percentile: 0.5
            window_size: 10
            min_window_size: 3
            slack: 0.1
        "#, &mut config).unwrap();

        {
            let mut filter = PercentileFilter::new(config.clone());

            assert_eq!(filter.get(), 100.0);

            filter.insert(1.0);
            assert_eq!(filter.get(), 100.0);

            filter.insert(2.0);
            assert_eq!(filter.get(), 100.0);

            filter.insert(3.0);
            assert_eq!(filter.get(), 2.1);

            filter.insert(4.0);
            assert_eq!(filter.get(), 3.1);

            for i in 5..11 {
                filter.insert(i as f32);
            }

            assert_eq!(filter.get(), 6.1);


            filter.insert(11.0);
            assert_eq!(filter.get(), 7.1);
        }

        // unsorted order
        {
            let mut filter = PercentileFilter::new(config.clone());
            filter.insert(6.0);

            for i in 1..11 {
                if i != 6 {
                    filter.insert(i as f32);
                }
            }

            assert_eq!(filter.get(), 6.1);
        }
    }

    #[test]
    fn empty_window_base_case() {
        let mut config = PercentileFilterConfig::default();
        protobuf::text::parse_text_proto(r#"
            max_value: 24
        "#, &mut config).unwrap();

        let mut filter = PercentileFilter::new(config.clone());

        assert_eq!(filter.get(), 24.0);

        filter.insert(200.0);
        assert_eq!(filter.get(), 24.0);

        filter.insert(1.0);
        assert_eq!(filter.get(), 24.0);
    }
}