//! A configuration owns one representative inventory rank. Reinsert its
//! other copies before comparing the global Nth score with deferred bounds.
use crate::{Build, Node, Search, Work, bounds::Range, budget::Budgets, product::Product};

pub(crate) struct Engines {
    copies: Vec<Vec<usize>>,
    pub choices: Vec<Choice>,
    pub may_score_nan: bool,
    pub template: crate::Assignment,
    pub prepared: Option<crate::grouped::Prepared>,
}

pub(crate) struct Choice {
    pub id: usize,
    pub upper: f64,
    pub count: u64,
}

impl Engines {
    pub fn new(search: &Search, groups: Vec<Vec<usize>>) -> Result<Self, &'static str> {
        let rows = &search.candidates[0];
        let mut copies = vec![vec![]; rows.len()];
        let mut seen = vec![false; rows.len()];
        for mut group in groups {
            group.sort_unstable();
            let &first = group.first().ok_or("Empty first-slot group")?;
            for &id in &group {
                if id >= rows.len() || std::mem::replace(&mut seen[id], true) {
                    return Err("First-slot groups must form a disjoint partition");
                }
                if !rows[id]
                    .iter()
                    .map(|x| x.to_bits())
                    .eq(rows[first].iter().map(|x| x.to_bits()))
                {
                    return Err("Inconsistent first-slot copies");
                }
            }
            copies[first] = group;
        }
        if seen.contains(&false) {
            return Err("Missing first-slot candidate");
        }
        Ok(Self {
            copies,
            choices: vec![],
            may_score_nan: false,
            template: Default::default(),
            prepared: None,
        })
    }

    pub fn bound(&mut self, search: &Search, work: &Work, count: u64) {
        let mut ranges = search.ranges(work);
        let mut bounds = vec![Range::UNKNOWN; search.graph.nodes.len()];
        let budgets = Budgets::new(search);
        for &id in &work.slots[0] {
            if self.copies[id].is_empty() {
                continue;
            }
            ranges[0] = search.slot_ranges(0, &[id]);
            search.graph.bounds(&ranges, &mut bounds, &budgets);
            if !search.feasible(&bounds, search.minimum[0]) {
                continue;
            }
            let hi = bounds[search.graph.roots[0]].hi;
            let mut upper = if hi.is_nan() { f64::INFINITY } else { hi };
            // The chosen engine can expose a product under a selector.
            // Specialize only the projection. Scoring keeps the shared basis.
            let product = match &search.graph.nodes[search.graph.roots[0]] {
                Node::Prod(_) => Product::new(&search.graph, &ranges, &bounds),
                Node::Threshold(_)
                | Node::Match(_)
                | Node::Lookup(..)
                | Node::Min(_)
                | Node::Max(_) => {
                    let mut graph = search.graph.clone();
                    graph.specialize(&ranges);
                    graph.bounds(&ranges, &mut bounds, &Default::default());
                    Product::new(&graph, &ranges, &bounds)
                }
                _ => None,
            };
            if let Some(mut product) = product {
                let mut slots: Vec<_> = work.slots.iter().map(Vec::as_slice).collect();
                slots[0] = std::slice::from_ref(&id);
                upper = upper.min(product.upper(search, &slots, None));
            }
            if upper < search.minimum[0] {
                continue;
            }
            self.may_score_nan |= hi.is_nan();
            self.choices.push(Choice { id, upper, count });
        }
        self.choices
            .sort_by(|a, b| a.upper.total_cmp(&b.upper).then(b.id.cmp(&a.id)));
    }

    pub fn restore(&self, builds: Vec<Build>, top_n: usize) -> Vec<Build> {
        let mut best = Vec::new();
        // A worker already returns sorted representatives. Merge the
        // engine ranks within each score tie, then materialize at most N
        // builds, even if every configuration has thousands of copies.
        for ties in builds.chunk_by(|a, b| a.value == b.value) {
            let mut ranks = Vec::new();
            for run in ties.chunk_by(|a, b| a.ids[0] == b.ids[0]) {
                ranks.extend(
                    self.copies[run[0].ids[0]]
                        .iter()
                        .take(top_n)
                        .map(|&id| (id, run)),
                );
            }
            ranks.sort_unstable_by_key(|&(id, _)| id);
            for (id, run) in ranks {
                for build in run {
                    let mut copy = build.clone();
                    copy.ids[0] = id;
                    best.push(copy);
                    if best.len() == top_n {
                        return best;
                    }
                }
            }
        }
        best
    }
}

pub(crate) fn rank(builds: &mut Vec<Build>, top_n: usize) {
    // Preserve JS insertion behavior for unordered scores.
    if builds.iter().any(|b| b.value.is_nan()) {
        for i in 1..builds.len() {
            let mut j = i;
            while j > 0
                && (builds[j].value > builds[j - 1].value
                    || (builds[j].value == builds[j - 1].value
                        && builds[j].ids < builds[j - 1].ids))
            {
                builds.swap(j, j - 1);
                j -= 1;
            }
        }
    } else {
        builds.sort_by(|a, b| {
            b.value
                .partial_cmp(&a.value)
                .unwrap()
                .then(a.ids.cmp(&b.ids))
        });
    }
    builds.truncate(top_n)
}
