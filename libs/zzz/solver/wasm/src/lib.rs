//! Numeric Search engine. Candidate IDs are always ranks in the original slot.
mod affine;
mod bounds;
mod budget;
mod coordinator;
mod cursor;
mod dominance;
mod engines;
mod graph;
mod grouped;
pub use grouped::{Assignment, SetRules, WorkerInit};
mod product;
mod prune;
mod score;
mod worker;

pub use coordinator::{CoordinatorState, Progress};
pub use graph::{Graph, Literal, Node};
use serde::{Deserialize, Serialize};
pub use worker::WorkerState;

#[derive(Clone, Serialize, Deserialize)]
pub struct Search {
    /// [slot][input rank][stat column]
    pub candidates: Vec<Vec<Vec<f64>>>,
    pub graph: Graph,
    pub minimum: Vec<f64>,
    pub top_n: usize,
    /// One-hot set-count reads. Projection leaves these column IDs intact.
    pub set_keys: Vec<usize>,
}

#[derive(Clone, Serialize, Deserialize)]
pub struct Work {
    pub slots: Vec<Vec<usize>>,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Build {
    pub value: f64,
    pub ids: Vec<usize>,
}

/// Deltas since the previous slice. When changed, builds replace the
/// worker's entire previous top N, including builds from earlier assignments.
#[derive(Default, Serialize, Deserialize)]
pub struct Update {
    pub computed: u64,
    pub failed: u64,
    pub skipped: u64,
    pub builds: Option<Vec<Build>>,
    pub idle: bool,
}

#[cfg(target_arch = "wasm32")]
mod wasm;
