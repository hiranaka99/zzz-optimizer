use crate::{
    Search, Work,
    bounds::{Range, SlotRanges},
};

impl Work {
    pub fn count(&self) -> u64 {
        self.slots.iter().map(|s| s.len() as u64).product()
    }
}

impl crate::Graph {
    pub(crate) fn violates_limits(&self, values: &[Range], minimum: &[f64]) -> bool {
        self.roots
            .iter()
            .zip(minimum)
            .skip(1)
            .any(|(&id, &min)| values[id].hi < min)
    }
}

impl Search {
    pub(crate) fn feasible(&self, values: &[Range], cutoff: f64) -> bool {
        values[self.graph.roots[0]].hi.partial_cmp(&cutoff) != Some(std::cmp::Ordering::Less)
            && !self.graph.violates_limits(values, &self.minimum)
    }

    /// Keep a candidate only if it can meet every active limit in combination
    /// with the other slots. A later slot sees the earlier eliminations.
    pub(crate) fn filter(&self, work: &mut Work, ranges: &mut SlotRanges, cutoff: f64) -> bool {
        let mut values = vec![Range::UNKNOWN; self.graph.nodes.len()];
        self.graph.bounds(ranges, &mut values, &Default::default());
        if !self.feasible(&values, cutoff) {
            work.slots[0].clear();
            return true;
        }
        let roots = &self.graph.roots;
        if values[roots[0]].lo >= cutoff
            && roots
                .iter()
                .zip(&self.minimum)
                .skip(1)
                .all(|(&id, &min)| values[id].lo >= min)
        {
            return false;
        }
        let mut changed = false;
        for (i, slot) in work.slots.iter_mut().enumerate() {
            if slot.len() <= 1 {
                continue;
            }
            let original = slot.len();
            slot.retain(|&id| {
                for (r, &x) in ranges[i].iter_mut().zip(&self.candidates[i][id]) {
                    *r = Range::point(x)
                }
                self.graph.bounds(ranges, &mut values, &Default::default());
                self.feasible(&values, cutoff)
            });
            if slot.is_empty() {
                return true;
            }
            ranges[i] = self.slot_ranges(i, slot);
            changed |= original != slot.len();
        }
        changed
    }

    /// All configurations must share the same arithmetic, including those
    /// that will be made infeasible by a limit or by dominance.
    pub(crate) fn normalize_shared(&mut self, work: &Work) {
        loop {
            let ranges = self.ranges(work);
            let folded = self.graph.fold(&ranges);
            let projected = crate::affine::project(self);
            if !folded && !projected {
                break;
            }
        }
        self.graph.simplify();
    }

    /// Pick one basis across the full product. In particular, a live score
    /// cutoff must never turn a varying multiplier into a constant.
    pub(crate) fn normalize(&mut self, work: &mut Work) {
        loop {
            let mut ranges = self.ranges(work);
            let folded = self.graph.fold(&ranges);
            let filtered = self.filter(work, &mut ranges, f64::NEG_INFINITY);
            if work.count() == 0 {
                return;
            }
            let projected = crate::affine::project(self);
            let mut values = vec![Range::UNKNOWN; self.graph.nodes.len()];
            self.graph
                .bounds(&self.ranges(work), &mut values, &Default::default());
            let dominated = self.prune_dominated(work, &values, None);
            if !folded && !filtered && !projected && !dominated {
                break;
            }
        }
        self.graph.simplify();
    }
}
