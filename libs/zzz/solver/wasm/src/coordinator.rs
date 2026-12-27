use crate::{Build, Search, Update, Work};

pub struct CoordinatorState {
    init: Search,
    pending: Option<Work>,
    progress: Progress,
    best: Vec<Build>,
}

#[derive(Default, serde::Serialize)]
pub struct Progress {
    pub computed: u64,
    pub failed: u64,
    pub skipped: u64,
    pub remaining: u64,
    pub total: u64,
}

impl CoordinatorState {
    pub fn prepare(search: Search) -> Result<Self, &'static str> {
        Self::prepare_with_basis(search, false)
    }

    pub fn prepare_with_basis(mut search: Search, shared: bool) -> Result<Self, &'static str> {
        if search.top_n == 0
            || search.candidates.is_empty()
            || search.minimum.is_empty()
            || search.minimum.len() != search.graph.roots.len()
        {
            return Err("Invalid Search dimensions");
        }
        let total = search
            .candidates
            .iter()
            .try_fold(1u64, |count, slot| {
                count
                    .checked_mul(slot.len() as u64)
                    .filter(|n| *n < (1 << 53))
            })
            .ok_or("Too many combinations")?;
        let mut pending = (total > 0).then(|| Work {
            slots: search
                .candidates
                .iter()
                .map(|slot| (0..slot.len()).collect())
                .collect(),
        });
        if let Some(work) = &mut pending {
            if shared {
                search.normalize_shared(work);
                let mut ranges = search.ranges(work);
                search.filter(work, &mut ranges, f64::NEG_INFINITY);
            } else {
                search.normalize(work);
            }
            if work.count() != 0 {
                let mut bounds = vec![crate::bounds::Range::UNKNOWN; search.graph.nodes.len()];
                search.graph.bounds(
                    &search.ranges(work),
                    &mut bounds,
                    &crate::budget::Budgets::new(&search),
                );
                if !search.feasible(&bounds, search.minimum[0]) {
                    work.slots[0].clear();
                }
            }
            if work.count() == 0 {
                pending = None;
            }
        }
        let remaining = pending.as_ref().map_or(0, Work::count);
        Ok(Self {
            init: search,
            pending,
            best: vec![],
            progress: Progress {
                remaining,
                skipped: total - remaining,
                total,
                ..Default::default()
            },
        })
    }

    pub fn init_payload(&self) -> &Search {
        &self.init
    }

    pub fn next_assignment(&mut self, _worker: usize) -> Option<Work> {
        self.pending.take()
    }

    pub fn on_worker_progress(&mut self, _worker: usize, update: Update) {
        let p = &mut self.progress;
        p.computed += update.computed;
        p.failed += update.failed;
        p.skipped += update.skipped;
        p.remaining -= update.computed + update.skipped;
        if let Some(builds) = update.builds {
            self.best = builds;
        }
    }

    pub fn builds(&self) -> &[Build] {
        &self.best
    }

    pub fn progress(&self) -> &Progress {
        &self.progress
    }
}
