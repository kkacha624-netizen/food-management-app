structure Meal where
  day : Nat
  kcal : Nat
  count : Nat

def total (day : Nat) (rows : List Meal) : Nat :=
  rows.foldl (fun acc m => acc + if m.day = day then m.kcal * m.count else 0) 0

theorem empty (d : Nat) : total d [] = 0 := rfl

theorem record (d : Nat) (xs : List Meal) (m : Meal) (h : m.day = d) :
    total d (xs ++ [m]) = total d xs + m.kcal * m.count := by
  simp [total, h, List.foldl_append]

theorem isolated (d : Nat) (xs : List Meal) (m : Meal) (h : m.day ≠ d) :
    total d (xs ++ [m]) = total d xs := by
  simp [total, h, List.foldl_append]

def main : IO Unit := do
  for n in List.range 100 do
    IO.println (total 1 [⟨1, 180, n⟩, ⟨2, 90, 3⟩, ⟨1, 90, 1⟩])
