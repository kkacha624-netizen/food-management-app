-- Day numbers are ordinals. Day 0 is the first supported day.
def inWeek (last day : Nat) : Bool :=
  decide (last - 6 ≤ day && day ≤ last)

theorem week_iff (last day : Nat) :
    inWeek last day = true ↔ ∃ offset : Nat, offset < 7 ∧ day + offset = last := by
  simp [inWeek]
  constructor
  · intro h
    exact ⟨last - day, by omega, by omega⟩
  · rintro ⟨i, hi, he⟩
    omega

-- One microgram corresponds to one thousandth of a milligram.
def asMicrograms (mg : Nat) := mg * 1000

theorem units_iff (mg result : Nat) :
    decide (result = asMicrograms mg) = true ↔
    result / 1000 = mg ∧ result % 1000 = 0 := by
  simp [asMicrograms]
  omega

def main : IO Unit := do
  for day in List.range 10 do
    IO.println s!"day,{day},{inWeek 8 day}"
  for mg in [0, 1, 100, 650, 3000, 25000] do
    IO.println s!"mg,{mg},{asMicrograms mg}"
