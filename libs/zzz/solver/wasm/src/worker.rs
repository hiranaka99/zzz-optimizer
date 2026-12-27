use crate::{Build, Search, Update, Work};

pub struct WorkerState {
    search: Search,
    current: Option<Work>,
    positions: Vec<usize>,
    ids: Vec<usize>,
    values: Vec<f64>,
    best: Vec<Build>,
}

impl WorkerState {
    pub fn init(search: Search) -> Self {
        Self {
            positions: vec![0; search.candidates.len()],
            ids: vec![0; search.candidates.len()],
            values: vec![0.; search.graph.nodes.len()],
            search,
            current: None,
            best: vec![],
        }
    }

    pub fn add_work(&mut self, work: Work) {
        assert!(self.current.is_none());
        self.positions.fill(0);
        self.current = Some(work);
    }

    /// Bound each slice by a build count so the same interface works natively
    /// and in Web Workers without a clock import.
    pub fn step_slice(&mut self, budget: usize) -> Update {
        let mut update = Update::default();
        let mut changed = false;
        for _ in 0..budget {
            let Some(work) = &self.current else { break };
            for (i, slot) in work.slots.iter().enumerate() {
                self.ids[i] = slot[self.positions[i]];
            }
            update.computed += 1;
            let Search {
                graph,
                candidates,
                minimum,
                top_n,
            } = &self.search;
            graph.evaluate(candidates, &self.ids, &mut self.values);
            if graph
                .roots
                .iter()
                .zip(minimum)
                .skip(1)
                .any(|(&id, &min)| min > self.values[id])
            {
                update.failed += 1;
            } else {
                let value = self.values[graph.roots[0]];
                if value >= minimum[0] {
                    let rank = self.best.partition_point(|b| {
                        b.value > value || (b.value == value && b.ids < self.ids)
                    });
                    if rank < *top_n {
                        self.best.insert(
                            rank,
                            Build {
                                value,
                                ids: self.ids.clone(),
                            },
                        );
                        self.best.truncate(*top_n);
                        changed = true;
                    }
                }
            }

            // Advance the Cartesian product, rightmost slot first.
            for i in (0..work.slots.len()).rev() {
                self.positions[i] += 1;
                if self.positions[i] < work.slots[i].len() {
                    break;
                }
                self.positions[i] = 0;
                if i == 0 {
                    self.current = None;
                    break;
                }
            }
        }
        update.idle = self.current.is_none();
        update.builds = changed.then(|| self.best.clone());
        update
    }
}
