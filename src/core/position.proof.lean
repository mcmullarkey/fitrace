import «position.def»

set_option velvet.semantics.termination "total"
set_option warningAsError true

/-- A sample's time, as a plain integer. -/
abbrev ms (sample : Sample) : Int := sample.time

abbrev timeAt (track : Array Sample) (i : Nat) : Int := (track[i]!).time

abbrev SortedByTime (track : Array Sample) : Prop :=
  ∀ i j : Nat, i < j → j < track.size → timeAt track i < timeAt track j

theorem time_mono {track : Array Sample} (sorted : SortedByTime track)
    (i j : Nat) (hij : i ≤ j) (hj : j < track.size) : timeAt track i ≤ timeAt track j := by
  rcases Nat.lt_or_eq_of_le hij with h | h
  · exact Int.le_of_lt (sorted i j h hj)
  · subst h; exact Int.le_refl _

/-- Only one neighboring pair surrounds a given time. -/
theorem pair_unique {track : Array Sample} (sorted : SortedByTime track) {t : Int} {i k : Nat}
    (hi : i + 1 < track.size) (hk : k + 1 < track.size)
    (i1 : timeAt track i ≤ t) (i2 : t < timeAt track (i + 1))
    (k1 : timeAt track k ≤ t) (k2 : t < timeAt track (k + 1)) : i = k := by
  rcases Nat.lt_trichotomy i k with h | h | h
  · have := time_mono sorted (i + 1) k h (by omega); omega
  · exact h
  · have := time_mono sorted (k + 1) i h (by omega); omega

theorem last_place {n : Nat} (h : 0 < n) : ((n : Int) - 1).toNat = n - 1 := by omega

theorem range_step {n a b : Nat} {pref rest : List Nat}
    (h : ForIn.toList [:n] = pref ++ a :: b :: rest) : b = a + 1 ∧ b < n := by
  rw [LemmaScript.range_toList] at h
  have ha : (List.range n)[pref.length]? = some a := by rw [h]; simp
  have hb : (List.range n)[pref.length + 1]? = some b := by rw [h]; simp
  grind

theorem range_last {n a : Nat} {pref : List Nat} (h : ForIn.toList [:n] = pref ++ [a]) : a + 1 = n := by
  rw [LemmaScript.range_toList] at h
  have ha : (List.range n)[pref.length]? = some a := by rw [h]; simp
  have hl : n = pref.length + 1 := by have := congrArg List.length h; simpa using this
  grind

theorem range_first {n a : Nat} {rest : List Nat} (h : ForIn.toList [:n] = a :: rest) : a = 0 := by
  rw [LemmaScript.range_toList] at h
  have ha : (List.range n)[0]? = some a := by rw [h]; simp
  grind

theorem range_empty {n : Nat} (h : ForIn.toList [:n] = []) : n = 0 := by
  rw [LemmaScript.range_toList] at h; simpa using h

/-- When the loop stops at `idx`, it holds the sample just before it. -/
theorem held_is_previous {track : Array Sample} {t : Int} {idx : Nat} {held : Sample}
    (started : ¬ t < timeAt track 0) (later : t < timeAt track idx)
    (inv : 0 < idx → held = track[((idx : Int) - 1).toNat]!) :
    ∃ k, k + 1 = idx ∧ held = track[k]! := by
  cases idx with
  | zero => exact absurd later started
  | succ k => exact ⟨k, rfl, by simpa using inv (by omega)⟩

/-- Nothing is recorded after the last sample. -/
theorem past_end {track : Array Sample} (sorted : SortedByTime track) {t : Int} {i : Nat}
    (hi : i < track.size) (h : timeAt track ((track.size : Int) - 1).toNat ≤ t) : ¬ t < timeAt track i := by
  rw [last_place (by omega)] at h
  have := time_mono sorted i (track.size - 1) (by omega) (by omega)
  omega

theorem found_pair {track : Array Sample} (sorted : SortedByTime track) {t : Int} {idx : Nat} {held : Sample}
    (inside : idx < track.size) (started : ¬ t < timeAt track 0) (later : t < timeAt track idx)
    (heldTime : (held.time : Int) ≤ t) (inv : 0 < idx → held = track[((idx : Int) - 1).toNat]!)
    (i : Nat) (hi : i + 1 < track.size) (i1 : timeAt track i ≤ t) (i2 : t < timeAt track (i + 1)) :
    Pure.betweenSamples held track[idx]! t = Pure.betweenSamples track[i]! track[i + 1]! t := by
  obtain ⟨k, rfl, rfl⟩ := held_is_previous started later inv
  have := pair_unique sorted hi inside i1 i2 heldTime later
  subst this; rfl

/-! ## Between two samples -/

/-- `reached` is within one unit of steady travel from `start` to `finish`. -/
def OnSchedule (start finish reached elapsed duration : Int) : Prop :=
  -duration < (reached - start) * duration - (finish - start) * elapsed ∧
    (reached - start) * duration - (finish - start) * elapsed < duration

def Between (start finish reached : Int) : Prop := min start finish ≤ reached ∧ reached ≤ max start finish

theorem along_on_schedule (start finish elapsed duration : Int) (h : 0 < duration) :
    OnSchedule start finish (start + Pure.floorDivide ((finish - start) * elapsed) duration) elapsed duration := by
  simp only [OnSchedule, Pure.floorDivide, Int.fdiv_eq_ediv_of_nonneg _ (show 0 ≤ duration by omega)]
  have e := Int.mul_ediv_add_emod ((finish - start) * elapsed) duration
  have p := Int.emod_nonneg ((finish - start) * elapsed) (show duration ≠ 0 by omega)
  have q := Int.emod_lt_of_pos ((finish - start) * elapsed) h
  have c : (start + (finish - start) * elapsed / duration - start) * duration
      = duration * ((finish - start) * elapsed / duration) := by
    rw [Int.add_comm start, Int.add_sub_cancel, Int.mul_comm]
  rw [c]; omega

theorem along_between (start finish elapsed duration : Int) (h : 0 < duration) (h0 : 0 ≤ elapsed) (h1 : elapsed ≤ duration) :
    Between start finish (start + Pure.floorDivide ((finish - start) * elapsed) duration) := by
  simp only [Between, Pure.floorDivide, Int.fdiv_eq_ediv_of_nonneg _ (show 0 ≤ duration by omega)]
  have none : (finish - start) * 0 / duration = 0 := by simp
  have all : (finish - start) * duration / duration = finish - start := Int.mul_ediv_cancel _ (by omega)
  rcases Int.le_total start finish with d | d
  · have lo := Int.ediv_le_ediv h (Int.mul_le_mul_of_nonneg_left h0 (show 0 ≤ finish - start by omega))
    have hi := Int.ediv_le_ediv h (Int.mul_le_mul_of_nonneg_left h1 (show 0 ≤ finish - start by omega))
    omega
  · have lo := Int.ediv_le_ediv h (Int.mul_le_mul_of_nonpos_left (show finish - start ≤ 0 by omega) h0)
    have hi := Int.ediv_le_ediv h (Int.mul_le_mul_of_nonpos_left (show finish - start ≤ 0 by omega) h1)
    omega

/-- At a sample's own time, the rider is at that sample, however long the hole after it. -/
theorem at_sample (a b : Sample) : Pure.betweenSamples a b a.time = .Live a.lat a.lon := by
  simp [Pure.betweenSamples]

/-- Inside a hole of 5,000 ms or less, the rider is live, on schedule and between the two samples. -/
theorem short_hole (a b : Sample) (t : Int) (started : ms a < t) (ended : t < ms b) (short : ms b - ms a ≤ 5000) :
    ∃ lat lon : Int, Pure.betweenSamples a b t = .Live (latE7 lat) (lonE7 lon) ∧
      OnSchedule a.lat b.lat lat (t - ms a) (ms b - ms a) ∧ OnSchedule a.lon b.lon lon (t - ms a) (ms b - ms a) ∧
      Between a.lat b.lat lat ∧ Between a.lon b.lon lon := by
  have ne : ¬ t = a.time := Int.ne_of_gt started
  have hole : ¬ ms b - ms a > 5000 := by omega
  have duration : 0 < ms b - ms a := by omega
  have elapsed : 0 ≤ t - ms a := by omega
  have within : t - ms a ≤ ms b - ms a := by omega
  refine ⟨a.lat + Pure.floorDivide ((b.lat - a.lat) * (t - ms a)) (ms b - ms a),
    a.lon + Pure.floorDivide ((b.lon - a.lon) * (t - ms a)) (ms b - ms a), ?_,
    along_on_schedule _ _ _ _ duration, along_on_schedule _ _ _ _ duration,
    along_between _ _ _ _ duration elapsed within, along_between _ _ _ _ duration elapsed within⟩
  simp [Pure.betweenSamples, Pure.isLongHole, LONGEST_INTERPOLATED_HOLE_MS, ne, hole]

/-- Strictly inside a longer hole, no position is invented. -/
theorem long_hole (a b : Sample) (t : Int) (started : ms a < t) (long : ms b - ms a > 5000) :
    Pure.betweenSamples a b t = .Gap := by
  have ne : ¬ t = a.time := Int.ne_of_gt started
  simp [Pure.betweenSamples, Pure.isLongHole, LONGEST_INTERPOLATED_HOLE_MS, ne, long]

/-- JavaScript multiplies exactly here: the largest product is far below 2^53. -/
theorem product_is_exact (start finish elapsed : Int)
    (hs : -1800000000 ≤ start ∧ start ≤ 1800000000) (hf : -1800000000 ≤ finish ∧ finish ≤ 1800000000)
    (he : 0 ≤ elapsed ∧ elapsed ≤ 5000) :
    -(2 ^ 53) < (finish - start) * elapsed ∧ (finish - start) * elapsed < 2 ^ 53 := by
  have a : (finish - start) * elapsed ≤ 3600000000 * elapsed := Int.mul_le_mul_of_nonneg_right (by omega) he.1
  have b : -3600000000 * elapsed ≤ (finish - start) * elapsed := Int.mul_le_mul_of_nonneg_right (by omega) he.1
  omega

/-! ## The whole ride: `positionAt` meets the contract written above it in position.ts -/

prove_correct isLongHole by
  velvet_vcgen [isLongHole] with finish

prove_correct betweenSamples by
  velvet_vcgen [betweenSamples] with finish

prove_correct positionAt by
  velvet_vcgen [positionAt] with expose_names
  -- before the first sample
  · intro _; trivial
  · intro i hi i1 _; exact absurd (Int.lt_of_le_of_lt (time_mono require_2 0 i (by omega) (by omega)) (Int.lt_of_le_of_lt i1 if_cond)) (Int.lt_irrefl _)
  · intro h; exact absurd if_cond (past_end require_2 require_1 (Int.le_of_eq h.symm))
  · intro h; exact absurd if_cond (past_end require_2 require_1 (Int.le_of_lt h))
  · exact absurd (range_empty h_empty) (by omega)
  -- entering the loop
  · have := range_first h_nonempty; omega
  · exact Int.not_lt.mp if_cond
  · intro _; rfl
  · intro h; have := range_first h_nonempty; omega
  -- stopping in the middle of the track
  · exact invariant_2
  · exact if_cond_1
  · intro h; exact absurd h if_cond
  · rw [ensures_1]
    exact found_pair require_2 (by have := range_step h_prefix; omega) if_cond if_cond_1 invariant_2 invariant_4
  · intro h; exact absurd if_cond_1 (past_end require_2 (by have := range_step h_prefix; omega) (Int.le_of_eq h.symm))
  · intro h; exact absurd if_cond_1 (past_end require_2 (by have := range_step h_prefix; omega) (Int.le_of_lt h))
  -- stepping to the next sample
  · have := range_step h_prefix; omega
  · exact Int.not_lt.mp if_cond_1
  · intro h; have := range_step h_prefix; omega
  · intro _; rw [(range_step h_prefix).1]; simp
  -- stopping at the last sample
  · exact invariant_2
  · exact if_cond_1
  · intro h; exact absurd h if_cond
  · rw [ensures_1]
    exact found_pair require_2 (by have := range_last h_prefix; omega) if_cond if_cond_1 invariant_2 invariant_4
  · intro h; exact absurd if_cond_1 (past_end require_2 (by have := range_last h_prefix; omega) (Int.le_of_eq h.symm))
  · intro h; exact absurd if_cond_1 (past_end require_2 (by have := range_last h_prefix; omega) (Int.le_of_lt h))
  -- leaving the loop
  · have e := range_last h_prefix
    refine ⟨Nat.le_refl _, Int.not_lt.mp if_cond_1, by omega, fun _ => ?_⟩
    rw [last_place require_1]; congr 1; omega
  -- exactly at the last sample
  · intro h; exact absurd h if_cond
  · intro i hi _ i2; rw [h_done_with.2.2.2 require_1] at if_cond_1
    exact absurd i2 (past_end require_2 hi (Int.le_of_eq if_cond_1.symm))
  · intro _; rw [h_done_with.2.2.2 require_1]
  · intro h; rw [h_done_with.2.2.2 require_1] at if_cond_1; exact absurd (if_cond_1 ▸ h) (Int.lt_irrefl _)
  -- after the last sample
  · intro h; exact absurd h if_cond
  · intro i hi _ i2; have hd := h_done_with.2.1; rw [h_done_with.2.2.2 require_1] at hd
    exact absurd i2 (past_end require_2 hi hd)
  · intro h; rw [h_done_with.2.2.2 require_1] at if_cond_1; exact absurd h if_cond_1
  · intro _; rw [h_done_with.2.2.2 require_1]

/-! ## Audit: the contract can be met, and nothing is assumed beyond Lean's standard axioms -/

example : ∃ track : Array Sample, 1 < track.size ∧ SortedByTime track :=
  ⟨#[⟨0, 10, 20⟩, ⟨1000, 20, 10⟩], by decide, by
    intro i j h hj
    have : j < 2 := hj
    obtain ⟨rfl, rfl⟩ : i = 0 ∧ j = 1 := by omega
    decide⟩

/-- info: 'positionAt.spec' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms positionAt.spec

/-- info: 'short_hole' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms short_hole

/-- info: 'long_hole' depends on axioms: [propext] -/
#guard_msgs in #print axioms long_hole

/-- info: 'product_is_exact' depends on axioms: [propext, Classical.choice, Quot.sound] -/
#guard_msgs in #print axioms product_is_exact
