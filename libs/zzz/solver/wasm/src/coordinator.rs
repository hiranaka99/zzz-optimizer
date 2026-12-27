use crate::engines::Engines;
use crate::{Assignment, Build, Search, SetRules, Update, Work, WorkerInit};

pub struct CoordinatorState {
    init: WorkerInit,
    schedule: Schedule,
    pending: Option<Assignment>,
    engines: Option<Engines>,
    progress: Progress,
    best: Vec<Build>,
    worker_bests: std::collections::BTreeMap<usize, Vec<Build>>,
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

    fn validate(search: &Search) -> Result<(), &'static str> {
        if search.top_n == 0
            || search.candidates.is_empty()
            || search.minimum.is_empty()
            || search.minimum.len() != search.graph.roots.len()
        {
            return Err("Invalid Search dimensions");
        }
        Ok(())
    }

    pub fn prepare_grouped(
        search: Search,
        rules: SetRules,
        shared: bool,
    ) -> Result<Self, &'static str> {
        Self::validate(&search)?;
        let (init, assignment, total) = rules.prepare(search, shared, None)?;
        let remaining = assignment.groups.iter().map(|g| g.count).sum();
        Ok(Self {
            schedule: Schedule::default(),
            init,
            pending: (remaining > 0).then_some(assignment),
            engines: None,
            best: vec![],
            worker_bests: Default::default(),
            progress: Progress {
                remaining,
                skipped: total - remaining,
                total,
                ..Default::default()
            },
        })
    }

    pub fn prepare_with_basis(mut search: Search, shared: bool) -> Result<Self, &'static str> {
        Self::validate(&search)?;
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
            schedule: Schedule::default(),
            init: search.into(),
            pending: pending.map(Into::into),
            engines: None,
            best: vec![],
            worker_bests: Default::default(),
            progress: Progress {
                remaining,
                skipped: total - remaining,
                total,
                ..Default::default()
            },
        })
    }

    /// Original first-slot ranks by configuration. Equal copies share one
    /// representative, but each returned build uses its actual inventory ID.
    pub fn prepare_engines(
        mut search: Search,
        rules: Option<SetRules>,
        groups: Vec<Vec<usize>>,
    ) -> Result<Self, &'static str> {
        Self::validate(&search)?;
        let single = groups.len() == 1;
        let mut engines = Engines::new(&search, groups)?;
        if single {
            // With a single configuration TS uses the ordinary scoring
            // basis, even when the inventory contains multiple copies.
            let copies = search.candidates[0].len() as u64;
            search.candidates[0].truncate(1);
            let mut state = match rules {
                Some(rules) => Self::prepare_grouped(search, rules, false)?,
                None => Self::prepare(search)?,
            };
            let p = &mut state.progress;
            p.total = p
                .total
                .checked_mul(copies)
                .filter(|n| *n < (1 << 53))
                .ok_or("Too many combinations")?;
            p.skipped = p.total - p.remaining;
            state.engines = Some(engines);
            return Ok(state);
        }
        if let Some(rules) = rules {
            let (init, assignment, total) = rules.prepare(search, true, Some(&mut engines))?;
            engines.template = assignment;
            let remaining = engines.choices.iter().map(|c| c.count).sum();
            return Ok(Self {
                schedule: Schedule::default(),
                init,
                pending: None,
                engines: Some(engines),
                best: vec![],
                worker_bests: Default::default(),
                progress: Progress {
                    total,
                    remaining,
                    skipped: total - remaining,
                    ..Default::default()
                },
            });
        }
        let mut state = Self::prepare_with_basis(search, true)?;
        let template = state.pending.take().unwrap_or_default();
        if let Some(work) = &template.work {
            engines.bound(
                &state.init.search,
                work,
                work.count() / work.slots[0].len() as u64,
            );
            let remaining = engines.choices.iter().map(|choice| choice.count).sum();
            state.progress.remaining = remaining;
            state.progress.skipped = state.progress.total - remaining;
        }
        engines.template = template;
        state.engines = Some(engines);
        Ok(state)
    }

    pub fn cutoff(&self) -> f64 {
        let search = &self.init.search;
        if self.best.len() == search.top_n {
            self.best[search.top_n - 1].value
        } else {
            search.minimum[0]
        }
    }

    pub fn init_payload(&self) -> &WorkerInit {
        &self.init
    }

    pub fn set_workers(&mut self, count: usize) -> usize {
        let mut count = self.progress.remaining.min(count as u64) as usize;
        if count > 1 {
            // Unordered JS insertion cannot be merged from independently
            // truncated lists. As in WorkerState::open, keep one traversal
            // when the score may be NaN.
            let search = &self.init.search;
            let ranges = search
                .candidates
                .iter()
                .enumerate()
                .map(|(slot, rows)| search.slot_ranges(slot, &(0..rows.len()).collect::<Vec<_>>()))
                .collect();
            let mut bounds = vec![crate::bounds::Range::UNKNOWN; search.graph.nodes.len()];
            search
                .graph
                .bounds(&ranges, &mut bounds, &crate::budget::Budgets::new(search));
            if bounds[search.graph.roots[0]].hi.is_nan() {
                count = 1;
            }
        }
        self.schedule.workers.resize_with(count, Seat::default);
        count
    }

    /// Freeze dispatch while accepting the final slices already in flight.
    pub fn stop(&mut self) {
        self.schedule.stopped = true;
    }

    pub fn next_assignment(&mut self, worker: usize) -> Option<Assignment> {
        if self.schedule.stopped
            || (!self.schedule.workers.is_empty() && worker >= self.schedule.workers.len())
        {
            return None;
        }
        if let Some(seat) = self.schedule.workers.get(worker)
            && (seat.active || seat.requested)
        {
            return None;
        }
        let cutoff = self.cutoff();
        if self.schedule.queue.is_empty() {
            let batch = self.next_batch(cutoff)?;
            self.schedule.partition(batch);
        }
        let mut batch = self.schedule.queue.pop()?;
        if let Some(plan) = self.engines.as_ref().and_then(|e| e.prepared.as_ref()) {
            plan.attach(&mut batch, &self.init.tables);
        }
        if let Some(seat) = self.schedule.workers.get_mut(worker) {
            seat.remaining = batch.count();
            seat.active = true;
            seat.declined = false;
        }
        batch.cutoff = Some(cutoff);
        Some(batch)
    }

    /// At most one reply in flight per donor, and one request per idle
    /// worker. A worker can finish before the request reaches its port.
    pub fn request_steal(&mut self) -> Option<usize> {
        if self.schedule.stopped {
            return None;
        }
        let workers = &mut self.schedule.workers;
        let idle = workers.iter().filter(|w| !w.active && !w.requested).count();
        if workers.iter().filter(|w| w.requested).count() >= idle {
            return None;
        }
        let (id, donor) = workers
            .iter_mut()
            .enumerate()
            .filter(|(_, w)| w.remaining >= 4096 && !w.requested && !w.declined)
            .max_by_key(|(_, w)| w.remaining)?;
        donor.requested = true;
        Some(id)
    }

    pub fn on_stolen_work(&mut self, worker: usize, work: Option<Assignment>) {
        let donor = &mut self.schedule.workers[worker];
        donor.requested = false;
        donor.declined = work.is_none();
        if let Some(batch) = work {
            donor.remaining -= batch.count();
            self.schedule.queue.push(batch);
            self.schedule
                .prune(&self.init.search, self.cutoff(), &mut self.progress);
        }
    }

    fn next_batch(&mut self, cutoff: f64) -> Option<Assignment> {
        if let Some(batch) = self.pending.take() {
            return Some(batch);
        }
        let engines = self.engines.as_mut()?;
        let template = &engines.template;
        while let Some(choice) = engines.choices.pop() {
            if let Some(plan) = &mut engines.prepared {
                let batch = plan.expand(
                    &self.init.search,
                    &mut self.init.tables,
                    template.groups.clone(),
                    Some(&choice),
                    cutoff,
                );
                let skipped =
                    choice.count - batch.groups.iter().map(|group| group.count).sum::<u64>();
                self.progress.skipped += skipped;
                self.progress.remaining -= skipped;
                if !batch.groups.is_empty() {
                    return Some(batch);
                }
            } else {
                let mut work = template.work.clone()?;
                work.slots[0] = vec![choice.id];
                return Some(work.into());
            }
        }
        None
    }

    pub fn on_worker_progress(&mut self, worker: usize, update: Update) {
        if let Some(seat) = self.schedule.workers.get_mut(worker) {
            seat.remaining -= update.computed + update.skipped;
            seat.active = !update.idle;
            seat.declined = false;
        }
        let p = &mut self.progress;
        p.computed += update.computed;
        p.failed += update.failed;
        p.skipped += update.skipped;
        p.remaining -= update.computed + update.skipped;
        if let Some(builds) = update.builds {
            let old = self.cutoff();
            let top_n = self.init.search.top_n;
            let builds = match &self.engines {
                Some(engines) => engines.restore(builds, top_n),
                None => builds,
            };
            self.worker_bests.insert(worker, builds);
            self.best.clear();
            self.best
                .extend(self.worker_bests.values().flatten().cloned());
            if self.worker_bests.len() > 1 {
                crate::engines::rank(&mut self.best, top_n);
            }
            let cutoff = self.cutoff();
            if cutoff <= old {
                return;
            }
            self.schedule
                .prune(&self.init.search, cutoff, &mut self.progress);
            if let Some(engines) = &mut self.engines {
                let n = engines.choices.partition_point(|c| c.upper < cutoff);
                for choice in engines.choices.drain(..n) {
                    self.progress.skipped += choice.count;
                    self.progress.remaining -= choice.count;
                }
            }
        }
    }

    pub fn builds(&self) -> &[Build] {
        &self.best
    }

    pub fn progress(&self) -> &Progress {
        &self.progress
    }
}

impl Assignment {
    fn count(&self) -> u64 {
        self.work
            .as_ref()
            .map_or_else(|| self.groups.iter().map(|g| g.count).sum(), Work::count)
    }
}

#[derive(Default)]
struct Seat {
    active: bool,
    remaining: u64,
    requested: bool,
    declined: bool,
}

#[derive(Default)]
struct Schedule {
    stopped: bool,
    workers: Vec<Seat>,
    queue: Vec<Assignment>,
}

impl Schedule {
    fn prune(&mut self, search: &Search, cutoff: f64, progress: &mut Progress) {
        self.queue.retain_mut(|a| {
            if let Some(work) = &a.work {
                let mut bounds = vec![crate::bounds::Range::UNKNOWN; search.graph.nodes.len()];
                search.graph.bounds(
                    &search.ranges(work),
                    &mut bounds,
                    &crate::budget::Budgets::new(search),
                );
                if !search.feasible(&bounds, cutoff) {
                    let count = work.count();
                    progress.skipped += count;
                    progress.remaining -= count;
                    return false;
                }
                return true;
            }
            a.groups.retain(|group| {
                if group.upper < cutoff {
                    progress.skipped += group.count;
                    progress.remaining -= group.count;
                    false
                } else {
                    true
                }
            });
            !a.groups.is_empty()
        });
    }

    fn partition(&mut self, batch: Assignment) {
        if self.workers.len() > 1 && !batch.groups.is_empty() {
            let size = batch.groups.len().div_ceil(self.workers.len() * 8);
            for groups in batch.groups.chunks(size) {
                self.queue.push(Assignment {
                    groups: groups.to_vec(),
                    ..Default::default()
                });
            }
            return;
        }
        self.queue.push(batch);
        while self.queue.len() < self.workers.len() {
            let Some(work) = self
                .queue
                .iter_mut()
                .filter_map(|a| a.work.as_mut())
                .max_by_key(|w| w.count())
            else {
                break;
            };
            let slot = work
                .slots
                .iter()
                .enumerate()
                .max_by_key(|(_, ids)| ids.len())
                .unwrap()
                .0;
            let size = work.slots[slot].len();
            if size < 2 {
                break;
            }
            let tail = work.slots[slot].split_off(size.div_ceil(2));
            let mut other = work.clone();
            other.slots[slot] = tail;
            self.queue.push(other.into());
        }
    }
}
