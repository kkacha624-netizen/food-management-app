-- Quantities are thousandths per 100 g times whole grams, before division.
def passes (known limit : Bool) (amount goal : Nat) : Bool :=
  known && if limit then decide (amount < goal) else decide (goal ≤ amount)

-- A lower target admits a nonnegative surplus. A strict upper target
-- requires a positive margin. Unknown totals can never pass.
def intended (known limit : Bool) (amount goal : Nat) : Prop :=
  known = true ∧
    if limit then ∃ margin : Nat, goal = amount + margin + 1
    else ∃ surplus : Nat, amount = goal + surplus

theorem passes_iff (k l : Bool) (a g : Nat) :
    passes k l a g = true ↔ intended k l a g := by
  cases k <;> cases l <;> simp [passes, intended]
  · constructor
    · intro h
      exact ⟨a - g, by omega⟩
    · rintro ⟨n, h⟩
      omega
  · constructor
    · intro h
      exact ⟨g - a - 1, by omega⟩
    · rintro ⟨n, h⟩
      omega

def portion (rate grams : Nat) := rate * grams

theorem portion_iff (rate grams actual : Nat) :
    decide (actual = portion rate grams) = true ↔
    actual * 100 = (rate * 100) * grams := by
  simp only [decide_eq_true_eq, portion]
  rw [Nat.mul_right_comm rate 100 grams]
  omega

def casesToCheck := [50, 60, 65, 17, 18, 20, 21, 22, 75, 65]

def main : IO Unit := do
  for (v, i) in casesToCheck.zipIdx do
    let limit := decide (i ≥ 8)
    let goal := v * (if limit then 10000 else 100000)
    for amount in [goal - 1, goal, goal + 1] do
      for known in [true, false] do
        IO.println s!"{known},{limit},{amount},{goal},{passes known limit amount goal}"
  for rate in [0, 107, 6300, 539000] do
    for grams in [1, 15, 100, 250] do
      IO.println s!"{rate},{grams},{portion rate grams}"

-- Each entry is a scaled contribution for one nutrient on one day.
def aggregate : List (Option Nat) → Option Nat
  | [] => some 0
  | x :: xs => do
    let a ← x
    let b ← aggregate xs
    return a + b

theorem aggregate_iff (xs : List (Option Nat)) (n : Nat) :
    decide (aggregate xs = some n) = true ↔
    none ∉ xs ∧ n = (xs.map (fun x => x.getD 0)).sum := by
  simp only [decide_eq_true_eq]
  induction xs generalizing n with
  | nil => simp [aggregate, eq_comm]
  | cons a xs ih =>
    cases a with
    | none => simp [aggregate]
    | some v =>
      cases h : aggregate xs with
      | none =>
        have missing : none ∈ xs := by
          apply Classical.byContradiction
          intro hn
          have he := (ih ((xs.map (fun x => x.getD 0)).sum)).mpr ⟨hn, rfl⟩
          rw [h] at he
          contradiction
        simp [aggregate, h, missing]
      | some b =>
        obtain ⟨known, total⟩ := (ih b).mp h
        simp [aggregate, h, known, total, eq_comm]

#guard aggregate [some 94500, some 535500] == some 630000
#guard aggregate [some 94500, none] == none
#guard aggregate [some 0] == some 0

theorem missing_iff (xs : List (Option Nat)) :
    decide (aggregate xs = none) = true ↔ none ∈ xs := by
  simp only [decide_eq_true_eq]
  constructor
  · intro h
    apply Classical.byContradiction
    intro hn
    have he := (aggregate_iff xs ((xs.map (fun x => x.getD 0)).sum)).mpr ⟨hn, rfl⟩
    simp [h] at he
  · intro h
    cases he : aggregate xs with
    | none => rfl
    | some n =>
      have known := ((aggregate_iff xs n).mp (by simp [he])).1
      contradiction
