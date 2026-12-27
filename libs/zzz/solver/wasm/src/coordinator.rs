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
    pub fn prepare(mut search: Search) -> Result<Self, &'static str> {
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
        if total > 0 {
            search.graph.fold_fixed(&search.candidates);
            crate::affine::project(&mut search);
            search.graph.simplify();
        }
        let pending = (total > 0).then(|| Work {
            slots: search
                .candidates
                .iter()
                .map(|slot| (0..slot.len()).collect())
                .collect(),
        });
        Ok(Self {
            init: search,
            pending,
            best: vec![],
            progress: Progress {
                remaining: total,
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
