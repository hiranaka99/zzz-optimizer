mod common;

use zzz_search::{Build, CoordinatorState, Graph, Node, Search, WorkerState};

#[test]
fn unrestricted_search_ranks_matching_builds_across_slices() {
    // All pairs whose combined second stat reaches 1. The first stat is
    // capped at 4, so two different pairs and two copies tie at the top.
    let left = [[2., 0.], [3., 1.], [2., 0.]];
    let right = [[1., 0.], [2., 1.], [0., 1.]];
    let search = Search {
        candidates: vec![left.map(Vec::from).into(), right.map(Vec::from).into()],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(4.),
                Node::Min(vec![0, 1]),
                Node::Read(1),
            ],
            roots: vec![2, 3],
        },
        minimum: vec![f64::NEG_INFINITY, 1.],
        top_n: 3,
        set_keys: vec![],
    };
    let mut coordinator = CoordinatorState::prepare(search).unwrap();
    let mut worker = WorkerState::init(coordinator.init_payload().clone());
    worker.add_work(coordinator.next_assignment(0).unwrap());
    while coordinator.progress().remaining > 0 {
        let update = worker.step_slice(2);
        assert!(update.computed + update.skipped > 0);
        coordinator.on_worker_progress(0, update);
    }
    let mut expected = Vec::new();
    for (i, a) in left.iter().enumerate() {
        for (j, b) in right.iter().enumerate() {
            if a[1] + b[1] >= 1. {
                expected.push(Build {
                    value: (a[0] + b[0]).min(4.),
                    ids: vec![i, j],
                });
            }
        }
    }
    expected.sort_by(|a, b| b.value.total_cmp(&a.value));
    assert_eq!(coordinator.builds(), &expected[..3]);
    let progress = coordinator.progress();
    assert_eq!(progress.total, 9);
    assert_eq!(progress.computed + progress.skipped, progress.total);
    assert_eq!(progress.failed, 2);
    assert!(coordinator.next_assignment(0).is_none());
}

fn run(search: Search) -> (Vec<Build>, u64) {
    let count = search
        .candidates
        .iter()
        .map(|s| s.len() as u64)
        .product::<u64>();
    let mut coordinator = CoordinatorState::prepare(search).unwrap();
    common::finish(&mut coordinator, count, 31);
    (
        coordinator.builds().to_vec(),
        coordinator.progress().skipped,
    )
}

#[test]
fn nan_in_a_shared_limit_and_score_is_not_less_than_a_cutoff() {
    let (builds, _) = run(Search {
        candidates: vec![vec![vec![1.], vec![0.], vec![-1.]]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(0.),
                Node::SumFrac([0, 1]),
                Node::Max(vec![2, 1]),
            ],
            roots: vec![3, 2],
        },
        minimum: vec![0.5, 0.5],
        top_n: 3,
        set_keys: vec![],
    });
    assert_eq!(builds.len(), 3);
    assert_eq!(builds[1].ids, [1]);
    assert!(builds[1].value.is_nan());
}

#[test]
fn lookup_defaults_and_missing_subscripts_have_distinct_comparison_semantics() {
    use zzz_search::Literal::{Number, Text};
    let (builds, _) = run(Search {
        candidates: vec![vec![
            vec![-1.],
            vec![0.],
            vec![0.5],
            vec![1.],
            vec![f64::NAN],
            vec![2.],
        ]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Subscript([0], vec![Text(1), Text(2), Text(3)]),
                Node::Const(9.),
                Node::Const(5.),
                Node::Lookup(vec![1, 2, 3], vec![1]),
                Node::Subscript([0], vec![Number(-0.), Number(3.), Number(f64::NAN)]),
                Node::Const(-1.),
                Node::Threshold([5, 6, 4, 6]),
                Node::Match([5, 5, 7, 3]),
            ],
            roots: vec![8, 5],
        },
        minimum: vec![f64::NEG_INFINITY, 0.],
        top_n: 6,
        set_keys: vec![],
    });
    let results: Vec<_> = builds.iter().map(|b| (b.ids[0], b.value)).collect();
    // undefined === undefined, NaN !== NaN. Both fail >= -1 but neither
    // violates the minimum, whose test is 0 > value.
    assert_eq!(
        results,
        [(3, 9.), (1, 5.), (5, 5.), (0, -1.), (2, -1.), (4, -1.)]
    );
}

fn pairs(min: f64) -> Search {
    // At most three independent pair bonuses. The ordinary term is projected
    // into the candidate table before the set-budget bound is applied.
    let mut nodes = vec![
        Node::Const(0.),
        Node::Const(2.),
        Node::Const(10.),
        Node::Read(4),
        Node::Const(0.5),
        Node::Prod(vec![4, 3]),
    ];
    let mut args = vec![5];
    for key in 0..4 {
        let read = nodes.len();
        nodes.push(Node::Read(key));
        nodes.push(Node::Threshold([read, 1, 2, 0]));
        args.push(read + 1)
    }
    let root = nodes.len();
    nodes.push(Node::Sum(args));
    Search {
        candidates: vec![
            (0..4)
                .map(|key| {
                    let mut v = vec![0.; 5];
                    v[key] = 1.;
                    v[4] = key as f64;
                    v
                })
                .collect();
            6
        ],
        graph: Graph {
            nodes,
            roots: vec![root],
        },
        minimum: vec![min],
        top_n: 5,
        set_keys: vec![0, 1, 2, 3],
    }
}

#[test]
fn one_hot_pairs_bound_a_sum_alongside_projected_columns() {
    let (builds, skipped) = run(pairs(40.));
    assert!(builds.is_empty());
    assert_eq!(skipped, 4096);
    let (builds, _) = run(pairs(36.));
    assert_eq!(builds.len(), 5);
    assert_eq!(
        builds[0],
        Build {
            ids: vec![1, 1, 2, 2, 3, 3],
            value: 36.
        }
    );
}

#[test]
fn dominance_requires_enough_earlier_replacements_that_also_meet_limits() {
    let (builds, skipped) = run(Search {
        candidates: vec![
            vec![
                vec![3., 0.],
                vec![2., 2.],
                vec![2., 1.],
                vec![2., 1.],
                vec![4., 0.],
            ],
            vec![vec![0., 0.], vec![0., 1.]],
        ],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(2.),
                Node::Min(vec![0, 1]),
                Node::Read(1),
            ],
            roots: vec![2, 3],
        },
        minimum: vec![f64::NEG_INFINITY, 1.],
        top_n: 2,
        set_keys: vec![],
    });
    assert_eq!(
        builds,
        [
            Build {
                ids: vec![0, 1],
                value: 2.
            },
            Build {
                ids: vec![1, 0],
                value: 2.
            }
        ]
    );
    assert!(skipped >= 2);
}

#[test]
fn the_worker_raises_its_cutoff_while_preserving_slot_order_and_boundary_ties() {
    let candidates: Vec<Vec<Vec<f64>>> = [1e16, -1e16, 0.1, 0.2, 0.3, 0.4]
        .into_iter()
        .map(|base| (0..8).map(|k| vec![base + 2. * k as f64]).collect())
        .collect();
    let mut expected = vec![];
    for mut rank in 0..8usize.pow(6) {
        let mut ids = vec![0; 6];
        for id in ids.iter_mut().rev() {
            *id = rank % 8;
            rank /= 8
        }
        let value = candidates
            .iter()
            .zip(&ids)
            .fold(0., |sum, (rows, &i)| sum + rows[i][0]);
        expected.push(Build { ids, value });
    }
    expected.sort_by(|a, b| b.value.total_cmp(&a.value));
    let (builds, skipped) = run(Search {
        candidates,
        graph: Graph {
            nodes: vec![Node::Read(0)],
            roots: vec![0],
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n: 10,
        set_keys: vec![],
    });
    assert_eq!(builds, &expected[..10]);
    assert!(skipped > 0);
}

#[test]
fn signed_zero_and_infinite_scores_survive_a_partial_batch() {
    let (builds, _) = run(Search {
        candidates: vec![vec![vec![0.], vec![2.], vec![-1.], vec![1.], vec![-2.]]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(-1.),
                Node::SumFrac([0, 1]),
                Node::Const(-0.),
                Node::Min(vec![2, 3]),
                Node::Max(vec![2, 4]),
            ],
            roots: vec![5],
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n: 5,
        set_keys: vec![],
    });
    assert_eq!(
        builds.iter().map(|b| b.ids[0]).collect::<Vec<_>>(),
        [3, 1, 4, 2, 0]
    );
    assert_eq!(builds[0].value, f64::INFINITY);
    assert_eq!(builds[4].value.to_bits(), (-0f64).to_bits());
}

struct Rng(u64);

impl Rng {
    fn index(&mut self, n: usize) -> usize {
        self.0 ^= self.0 << 13;
        self.0 ^= self.0 >> 7;
        self.0 ^= self.0 << 17;
        (self.0 as usize) % n
    }
    fn pick<T: Copy>(&mut self, items: &[T]) -> T {
        items[self.index(items.len())]
    }
}

/// Enumerate every build directly in inventory order. Insertion uses JS
/// comparisons because a possible NaN score makes sorting non-transitive.
fn exhaustive(search: &Search, score: impl Fn(&[f64]) -> (f64, f64)) -> Vec<Build> {
    let total = search.candidates.iter().map(Vec::len).product::<usize>();
    let mut result: Vec<Build> = Vec::new();
    let mut cutoff = search.minimum[0];
    for mut rank in 0..total {
        let mut ids = vec![0; search.candidates.len()];
        for (i, slot) in search.candidates.iter().enumerate().rev() {
            ids[i] = rank % slot.len();
            rank /= slot.len();
        }
        let mut reads = vec![0.; search.candidates[0][0].len()];
        for (slot, &id) in search.candidates.iter().zip(&ids) {
            for (sum, &x) in reads.iter_mut().zip(&slot[id]) {
                *sum += x
            }
        }
        let (value, limit) = score(&reads);
        if search.minimum.get(1).is_some_and(|&min| min > limit)
            || value < cutoff
            || (result.len() == search.top_n && value == cutoff)
        {
            continue;
        }
        if result.len() == search.top_n {
            result.pop();
        }
        let pos = result
            .iter()
            .rposition(|b| b.value >= value || value.is_nan() || b.value.is_nan())
            .map_or(0, |p| p + 1);
        result.insert(pos, Build { ids, value });
        if result.len() == search.top_n {
            cutoff = result.last().unwrap().value
        }
    }
    result
}

fn assert_same(seed: usize, actual: &[Build], expected: &[Build]) {
    assert_eq!(actual.len(), expected.len(), "seed {seed}");
    for (a, e) in actual.iter().zip(expected) {
        assert_eq!(a.ids, e.ids, "seed {seed}: {a:?} vs {e:?}");
        if e.value.is_nan() {
            assert!(a.value.is_nan(), "seed {seed}")
        } else {
            assert_eq!(
                a.value.to_bits(),
                e.value.to_bits(),
                "seed {seed}: {a:?} vs {e:?}"
            )
        }
    }
}

#[test]
fn shared_fractions_and_table_branches_match_exhaustive_search() {
    use zzz_search::Literal::{Number, Text};
    const EDGE: [f64; 12] = [
        0.,
        -0.,
        -1.,
        1.,
        2.,
        -2.,
        0.5,
        3.,
        f64::INFINITY,
        f64::NEG_INFINITY,
        f64::NAN,
        f64::from_bits(1),
    ];
    for seed in 1..=250 {
        let mut rng = Rng(seed);
        let width = if seed % 10 == 0 { 9 } else { 4 };
        let candidates = (0..3)
            .map(|_| {
                (0..width)
                    .map(|_| {
                        let range = if seed % 3 == 0 { &EDGE[..6] } else { &EDGE[..] };
                        vec![rng.pick(range), rng.pick(range), rng.pick(&EDGE[..8])]
                    })
                    .collect()
            })
            .collect();
        let kind = rng.index(4);
        let search = Search {
            candidates,
            graph: Graph {
                nodes: vec![
                    Node::Read(0),
                    Node::Read(1),
                    Node::Read(2),
                    Node::SumFrac([0, 1]),
                    Node::Const(0.),
                    Node::Subscript([2], vec![Text(3), Text(7), Text(2)]),
                    Node::Subscript([2], vec![Number(-0.), Number(3.), Number(-1.)]),
                    Node::Const(11.),
                    Node::Const(-5.),
                    Node::Lookup(vec![5, 7, 6, 8], vec![3, 7]),
                    Node::Threshold([3, 4, 9, 7]),
                    Node::Match([6, 4, 7, 10]),
                    Node::Min(vec![11, 9]),
                    Node::Max(vec![12, 10]),
                    Node::Prod(vec![13, 3]),
                    Node::Sum(vec![14, 11]),
                ],
                roots: vec![[3, 11, 13, 15][kind], 3],
            },
            minimum: vec![f64::NEG_INFINITY, rng.pick(&EDGE[..6])],
            top_n: 1 + rng.index(8),
            set_keys: vec![],
        };
        let expected = exhaustive(&search, |r| {
            let f = r[0] / (r[0] + r[1]);
            let bonus = if r[2] == 0. {
                -0.
            } else if r[2] == 1. {
                -5.
            } else {
                11.
            };
            let gate = if f >= 0. { bonus } else { 11. };
            let matched = if r[2] == 0. { 11. } else { gate };
            let high = if f >= 0. && r[2] == 0. { -0. } else { gate };
            ([f, matched, high, high * f + matched][kind], f)
        });
        let (builds, _) = run(search);
        assert_same(seed as usize, &builds, &expected)
    }
}

#[test]
fn infinite_multipliers_do_not_turn_zero_offsets_into_nan() {
    let search = Search {
        candidates: vec![vec![vec![1.], vec![-1.], vec![0.]]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(f64::INFINITY),
                Node::Prod(vec![1, 0]),
            ],
            roots: vec![2],
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n: 3,
        set_keys: vec![],
    };
    let expected = exhaustive(&search, |r| (f64::INFINITY * r[0], 0.));
    assert_same(0, &run(search).0, &expected);
}

#[test]
fn randomized_one_hot_pairs_fours_and_repeated_gates_match_exhaustive_search() {
    for seed in 1..=64 {
        let mut rng = Rng(seed);
        let mut search = pairs(rng.pick(&[-50., 1., 12., 16., 20., 30.]));
        search.top_n = 1 + rng.index(6);
        for slot in &mut search.candidates {
            slot.truncate(3);
            for row in slot {
                row.fill(0.);
                row[rng.index(4)] = 1.;
                row[4] = rng.index(8) as f64;
            }
        }
        let nodes = &mut search.graph.nodes;
        nodes.truncate(6);
        nodes.push(Node::Const(4.));
        let gates: Vec<_> = (0..12)
            .map(|_| (rng.index(4), rng.pick(&[2, 4]), rng.index(15) as f64 - 4.))
            .collect();
        let mut args = vec![];
        for &(key, pieces, bonus) in &gates {
            let i = nodes.len();
            nodes.push(Node::Read(key));
            nodes.push(Node::Const(bonus));
            nodes.push(Node::Threshold([
                i,
                if pieces == 2 { 1 } else { 6 },
                i + 1,
                0,
            ]));
            args.push(i + 2);
        }
        args.insert(5, 5);
        search.graph.roots[0] = nodes.len();
        nodes.push(Node::Sum(args));
        let expected = exhaustive(&search, |r| {
            let mut score = r[4] * 0.5;
            for &(k, n, bonus) in &gates {
                if r[k] >= n as f64 {
                    score += bonus
                }
            }
            (score, 0.)
        });
        assert_same(seed as usize, &run(search).0, &expected);
    }
}

#[test]
fn a_new_cutoff_can_skip_whole_prefixes_in_a_partially_scored_product() {
    let search = Search {
        candidates: vec![(0..7).map(|id| vec![id as f64]).collect(); 3],
        graph: Graph {
            nodes: vec![Node::Read(0)],
            roots: vec![0],
        },
        minimum: vec![0.],
        top_n: 2,
        set_keys: vec![],
    };
    let mut worker = WorkerState::init(search);
    worker.add_work(zzz_search::Work {
        slots: vec![(0..7).collect(); 3],
    });
    let mut update = worker.step_slice(4);
    let mut computed = update.computed;
    let mut skipped = update.skipped;
    worker.raise_cutoff(18.);
    let mut best = None;
    while !update.idle {
        update = worker.step_slice(3);
        if update.builds.is_some() {
            best = update.builds.take()
        }
        computed += update.computed;
        skipped += update.skipped;
    }
    assert_eq!(computed + skipped, 343);
    assert!(skipped > 0);
    assert_eq!(best.unwrap()[0].ids, [6, 6, 6]);
}

#[test]
fn generated_shared_formula_dags_match_the_cartesian_product() {
    // Build an independent truth table for every attainable integer stat
    // pair while generating the expression. No solver code evaluates it.
    for seed in 1..=100 {
        let mut rng = Rng(seed);
        let mut nodes = vec![
            Node::Read(0),
            Node::Read(1),
            Node::Const(2.),
            Node::Const(5.),
        ];
        let width = 10;
        let mut values: Vec<_> = (0..width * width)
            .map(|p| vec![(p / width) as f64, (p % width) as f64, 2., 5.])
            .collect();
        for _ in 0..12 {
            let i = nodes.len();
            let a = i - 1;
            let b = rng.index(i);
            let x = rng.index(i);
            let y = rng.index(i);
            let op = rng.index(6);
            nodes.push(match op {
                0 => Node::Sum(vec![a, b]),
                1 => Node::Prod(vec![a, b]),
                2 => Node::Min(vec![a, b]),
                3 => Node::Max(vec![a, b]),
                4 => Node::Threshold([x, y, a, b]),
                _ => Node::Match([x, y, a, b]),
            });
            for row in &mut values {
                row.push(match op {
                    0 => row[a] + row[b],
                    1 => row[a] * row[b],
                    2 => row[a].min(row[b]),
                    3 => row[a].max(row[b]),
                    4 => row[if row[x] >= row[y] { a } else { b }],
                    _ => row[if row[x] == row[y] { a } else { b }],
                });
            }
        }
        let limit = rng.index(nodes.len());
        let search = Search {
            graph: Graph {
                nodes,
                roots: vec![15, limit],
            },
            candidates: (0..3)
                .map(|_| {
                    (0..10)
                        .map(|_| vec![rng.index(4) as f64, rng.index(4) as f64])
                        .collect()
                })
                .collect(),
            minimum: vec![f64::NEG_INFINITY, rng.index(12) as f64],
            top_n: 1 + rng.index(6),
            set_keys: vec![],
        };
        let expected = exhaustive(&search, |r| {
            let row = &values[(r[0] as usize) * width + r[1] as usize];
            (row[15], row[limit])
        });
        assert_same(seed as usize, &run(search).0, &expected)
    }
}

#[test]
fn shared_affine_columns_use_the_first_expression_term_order() {
    // The two equivalent weighted columns are interned together by Pando.
    // The order of the first one gives 1, sorting by stat ID would give 0.
    let (builds, _) = run(Search {
        candidates: vec![vec![vec![1e16, 1., -1e16], vec![-1e16, -1., 1e16]]],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Read(1),
                Node::Read(2),
                Node::Sum(vec![0, 2, 1]),
                Node::Sum(vec![0, 1, 2]),
                Node::Min(vec![3, 4]),
            ],
            roots: vec![5],
        },
        minimum: vec![f64::NEG_INFINITY],
        top_n: 2,
        set_keys: vec![],
    });
    assert_eq!(
        builds[0],
        Build {
            ids: vec![0],
            value: 1.
        }
    )
}

#[test]
fn a_broadcast_cutoff_removes_stale_builds_even_when_all_remaining_work_is_skipped() {
    let mut worker = WorkerState::init(pairs(-1.));
    worker.add_work(zzz_search::Work {
        slots: vec![vec![0]; 6],
    });
    let first = worker.step_slice(1);
    assert_eq!(first.builds.unwrap().len(), 1);
    worker.add_work(zzz_search::Work {
        slots: vec![vec![1, 2, 3]; 6],
    });
    worker.raise_cutoff(40.);
    let last = worker.step_slice(1);
    assert!(last.idle);
    assert_eq!(last.skipped, 729);
    assert_eq!(last.builds, Some(vec![]));
}

#[test]
fn unchanged_affine_terms_keep_operand_order_when_a_branch_is_flattened() {
    // x and z count the first and third choices. For u = x + 1.3,
    // score x >= 6 ? 10.6 : (z >= 2 ? u : 0) + u as in TypeScript.
    let (builds, _) = run(Search {
        candidates: vec![vec![vec![1., 0.], vec![0., 0.], vec![0., 1.]]; 6],
        graph: Graph {
            nodes: vec![
                Node::Read(0),
                Node::Const(1.3),
                Node::Sum(vec![0, 1]),
                Node::Read(1),
                Node::Const(2.),
                Node::Const(0.),
                Node::Threshold([3, 4, 2, 5]),
                Node::Sum(vec![6, 2]),
                Node::Const(6.),
                Node::Const(10.6),
                Node::Threshold([0, 8, 9, 7]),
            ],
            roots: vec![10],
        },
        top_n: 5,
        minimum: vec![f64::NEG_INFINITY],
        set_keys: vec![0, 1],
    });
    assert_eq!(builds[0].ids, [0, 0, 0, 0, 2, 2]);
    assert_eq!(builds[0].value.to_bits(), 10.600000000000001_f64.to_bits());
}
