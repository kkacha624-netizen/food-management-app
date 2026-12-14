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
