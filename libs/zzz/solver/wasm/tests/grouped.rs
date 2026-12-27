use zzz_search::{Build, CoordinatorState, Graph, Node, Search, SetRules, WorkerState};

fn run(search: Search, rules: SetRules, total: u64) -> (Vec<Build>, u64) {
    let mut coordinator = CoordinatorState::prepare_grouped(search, rules, false).unwrap();
    let mut worker = WorkerState::init(coordinator.init_payload().clone());
    while let Some(work) = coordinator.next_assignment(0) {
        worker.add_work(work);
        loop {
            let update = worker.step_slice(7);
            let idle = update.idle;
            coordinator.on_worker_progress(0, update);
            if idle {
                break;
            }
        }
    }
    let p = coordinator.progress();
    assert_eq!(p.total, total);
    assert_eq!(p.remaining, 0);
    assert_eq!(p.computed + p.skipped, total);
    (coordinator.builds().to_vec(), p.skipped)
}

fn inventory(sets: &[Vec<usize>], top_n: usize) -> Search {
    let mut candidates = vec![vec![vec![0.; 4]]];
    for slot in sets {
        candidates.push(
            slot.iter()
                .enumerate()
                .map(|(i, &set)| {
                    let mut row = vec![0.; 4];
                    row[set] = 1.;
                    row[3] = 10. - i as f64;
                    row
                })
                .collect(),
        );
    }
    Search {
        candidates,
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(4.),
                Node::Read(3),
                Node::Const(-1.),
                Node::Prod(vec![2, 3]),
                Node::Threshold([0, 1, 2, 4]),
            ],
            roots: vec![5],
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n,
        set_keys: vec![0, 1, 2],
    }
}

#[test]
fn four_plus_two_search_matches_every_legal_assignment_including_ties() {
    let sets = vec![vec![0, 1, 2]; 6];
    let search = inventory(&sets, 500);
    let rules = SetRules {
        sets,
        fours: vec![],
        pairs: vec![1, 2],
        rainbow: false,
    };
    let mut expected = Vec::new();
    for mut n in 0..3_usize.pow(6) {
        let mut ids = vec![0; 7];
        let mut counts = [0; 3];
        for id in &mut ids[1..] {
            *id = n % 3;
            n /= 3;
            counts[*id] += 1;
        }
        if counts.contains(&4) && counts[1..].contains(&2) {
            let score = ids[1..].iter().map(|&id| 10. - id as f64).sum::<f64>();
            expected.push(Build {
                value: if counts[0] == 4 { score } else { -score },
                ids,
            });
        }
    }
    expected.sort_by(|a, b| b.value.total_cmp(&a.value).then(a.ids.cmp(&b.ids)));
    assert_eq!(run(search, rules, expected.len() as u64).0, expected);
}

#[test]
fn rainbow_assigns_all_fifths_sixths_and_distinct_singles_exactly_once() {
    for pairs in [vec![], vec![0], vec![1]] {
        let sets = vec![vec![0, 1, 2]; 6];
        let search = inventory(&sets, 500);
        let mut expected = Vec::new();
        for mut n in 0..3_usize.pow(6) {
            let mut ids = vec![0; 7];
            let mut counts = [0; 3];
            for id in &mut ids[1..] {
                *id = n % 3;
                n /= 3;
                counts[*id] += 1;
            }
            if counts[0] >= 4 && (pairs.is_empty() || pairs.iter().any(|&p| counts[p] >= 2)) {
                let value = ids[1..].iter().map(|&id| 10. - id as f64).sum::<f64>();
                expected.push(Build { value, ids });
            }
        }
        let rules = SetRules {
            sets,
            fours: vec![0, 0],
            pairs,
            rainbow: true,
        };
        expected.sort_by(|a, b| b.value.total_cmp(&a.value).then(a.ids.cmp(&b.ids)));
        assert_eq!(run(search, rules, expected.len() as u64).0, expected);
    }
}

#[test]
fn shared_basis_multiplies_each_candidate_before_a_partition_fixes_the_read() {
    // All builds read 1+5 or 1+4. Each allocation fixes both choices, but
    // 0.1*1 + 0.1*5 rounds to 0.6, one ULP below 0.1*(1+5).
    let sets = vec![vec![0], vec![0], vec![0], vec![0], vec![0, 1], vec![1]];
    let mut search = inventory(&sets, 2);
    for row in search.candidates.iter_mut().flatten() {
        row[3] = 0.;
    }
    search.candidates[1][0][3] = 1.;
    search.candidates[5][0][3] = 5.;
    search.candidates[5][1][3] = 4.;
    search.graph = Graph {
        nodes: vec![Node::Read(3), Node::Const(0.1), Node::Prod(vec![0, 1])],
        roots: vec![2],
    };
    let rules = SetRules {
        sets,
        fours: vec![0],
        pairs: vec![],
        rainbow: true,
    };
    let (builds, _) = run(search, rules, 2);
    assert_eq!(builds[0].value.to_bits(), 0.6_f64.to_bits());
    assert_eq!(builds[1].value.to_bits(), 0.5_f64.to_bits());
}

#[test]
fn preparation_filters_limits_and_reuses_a_bucket_under_opposite_set_bonuses() {
    // The same first slot belongs to two groups. Four of set 0 favors
    // earlier, stronger items. Four of set 1 reverses that preference.
    let sets = vec![
        vec![0, 0, 0],
        vec![0],
        vec![0, 1],
        vec![0, 1],
        vec![1],
        vec![1],
    ];
    let mut search = inventory(&sets, 1);
    search.candidates[1][0][3] = 40.;
    search.candidates[1][1][3] = 20.;
    search.candidates[1][2][3] = 1.;
    search.minimum.push(60.);
    search.graph.nodes.extend([
        Node::Const(200.),
        Node::Sum(vec![6, 4]),
        Node::Threshold([0, 1, 2, 7]),
    ]);
    search.graph.roots = vec![8, 2];
    let rules = SetRules {
        sets,
        fours: vec![],
        pairs: vec![],
        rainbow: false,
    };
    let mut coordinator = CoordinatorState::prepare_grouped(search, rules, false).unwrap();
    // Two infeasible choices, one dominated item in the first group.
    assert_eq!(coordinator.progress().total, 6);
    assert!(coordinator.progress().skipped >= 3);
    let mut worker = WorkerState::init(coordinator.init_payload().clone());
    while let Some(assignment) = coordinator.next_assignment(0) {
        worker.add_work(assignment);
        loop {
            let update = worker.step_slice(1);
            let idle = update.idle;
            coordinator.on_worker_progress(0, update);
            if idle {
                break;
            }
        }
    }
    assert_eq!(coordinator.progress().remaining, 0);
    assert_eq!(
        coordinator.builds(),
        [Build {
            value: 132.,
            ids: vec![0, 1, 0, 1, 1, 0, 0]
        }]
    );
}

#[test]
fn a_single_partner_can_forbid_every_stronger_replacement_even_after_splitting() {
    // All four-piece slots vary, forcing worker subdivision. Item zero in
    // the other slot has more of the only useful stat but makes a pair,
    // activating the penalty and leaving item one as the legal winner.
    for singleton in [4, 5] {
        let mut sets = vec![vec![0; 40]; 4];
        sets.extend([vec![1, 2], vec![1, 2]]);
        sets[singleton].pop();
        let mut search = inventory(&sets, 1);
        for slot in &mut search.candidates[1..5] {
            for (id, row) in slot.iter_mut().enumerate() {
                row[3] = id as f64;
            }
        }
        search.graph = Graph {
            nodes: vec![
                Node::Read(1),
                Node::Const(2.),
                Node::Const(-1.),
                Node::Read(3),
                Node::Threshold([0, 1, 2, 3]),
            ],
            roots: vec![4],
        };
        let rules = SetRules {
            sets,
            fours: vec![0],
            pairs: vec![],
            rainbow: true,
        };
        let (found, skipped) = run(search, rules, 2 * 40_u64.pow(4));
        let mut ids = vec![0, 39, 39, 39, 39, 1, 1];
        ids[singleton + 1] = 0;
        assert_eq!(found, [Build { value: 175., ids }]);
        assert!(skipped > 0);
    }
}

#[test]
fn a_dominated_disc_still_defines_the_original_group_arithmetic() {
    let sets = vec![vec![0, 0], vec![0], vec![0], vec![0], vec![1], vec![1]];
    let mut search = inventory(&sets, 1);
    for row in search.candidates.iter_mut().flatten() {
        row[3] = 0.;
    }
    search.candidates[1][0][3] = 5.;
    search.candidates[1][1][3] = 4.;
    search.candidates[2][0][3] = 1.;
    search.graph = Graph {
        nodes: vec![Node::Read(3), Node::Const(0.1), Node::Prod(vec![0, 1])],
        roots: vec![2],
    };
    let rules = SetRules {
        sets,
        fours: vec![0],
        pairs: vec![1],
        rainbow: false,
    };
    let (builds, skipped) = run(search, rules, 2);
    assert_eq!(skipped, 1);
    assert_eq!(builds[0].value.to_bits(), 0.6_f64.to_bits());
}

#[test]
fn distinct_pair_prefixes_exclude_equal_sets_after_a_live_cutoff() {
    // Either pair activates a penalty. Of the 100 off-slot choices,
    // only 6*7 + 4*3 distinct choices are worth scoring.
    let sets = vec![
        vec![1, 1, 1, 1, 1, 1, 2, 2, 2, 2],
        vec![0; 5],
        vec![0],
        vec![0],
        vec![0],
        vec![1, 1, 1, 2, 2, 2, 2, 2, 2, 2],
    ];
    let mut search = inventory(&sets, 500);
    search.graph = Graph {
        nodes: vec![
            Node::Read(1),
            Node::Read(2),
            Node::Max(vec![0, 1]),
            Node::Const(2.),
            Node::Const(-1.),
            Node::Read(3),
            Node::Threshold([2, 3, 4, 5]),
        ],
        roots: vec![6],
    };
    let mut expected = Vec::new();
    for a in 0..10 {
        for b in 0..10 {
            for mid in 0..5 {
                let value = 60. - (a + b + mid) as f64;
                if sets[0][a] != sets[5][b] && value >= 54. {
                    expected.push(Build {
                        value,
                        ids: vec![0, a, mid, 0, 0, 0, b],
                    });
                }
            }
        }
    }
    expected.sort_by(|a, b| b.value.total_cmp(&a.value).then(a.ids.cmp(&b.ids)));
    let rules = SetRules {
        sets,
        fours: vec![0],
        pairs: vec![],
        rainbow: true,
    };
    let mut c = CoordinatorState::prepare_grouped(search, rules, false).unwrap();
    let mut w = WorkerState::init(c.init_payload().clone());
    while let Some(work) = c.next_assignment(0) {
        w.add_work(work);
        c.on_worker_progress(0, w.step_slice(1));
        w.raise_cutoff(54.);
        loop {
            let update = w.step_slice(3);
            let idle = update.idle;
            c.on_worker_progress(0, update);
            let p = c.progress();
            assert_eq!(p.computed + p.skipped + p.remaining, 500);
            if idle {
                break;
            }
        }
    }
    assert_eq!(c.builds(), expected);
    assert_eq!(c.progress().remaining, 0);
    assert!(c.progress().skipped > 230);
}

#[test]
fn an_impossible_pair_and_an_impossible_limit_both_finish_without_worker_work() {
    let sets = vec![vec![0, 1]; 6];
    for pair in [0, 1] {
        let mut search = inventory(&sets, 1);
        search.graph.roots.push(2);
        search.minimum.push(100.);
        let rules = SetRules {
            sets: sets.clone(),
            fours: vec![0],
            pairs: vec![pair],
            rainbow: false,
        };
        let total = if pair == 0 { 0 } else { 15 };
        let (builds, skipped) = run(search, rules, total);
        assert!(builds.is_empty());
        assert_eq!(skipped, total);
    }
}
