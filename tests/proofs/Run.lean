import «position.def»

/-! Reads one ride per line, as `sliderTime time lat lon time lat lon ...`, and prints the generated code's answer. -/

def rideOf : List Int → List Sample
  | time :: lat :: lon :: rest => ⟨time, lat, lon⟩ :: rideOf rest
  | _ => []

def answer : Option Position → String
  | some .NotStarted => "NotStarted"
  | some .Gap => "Gap"
  | some (.Live lat lon) => s!"Live {lat} {lon}"
  | some (.Finished lat lon) => s!"Finished {lat} {lon}"
  | none => "failed"

def main : IO Unit := do
  for line in (← (← IO.getStdin).readToEnd).splitOn "\n" do
    match (line.splitOn " ").filterMap String.toInt? with
    | time :: samples => IO.println (answer (positionAt (rideOf samples).toArray time))
    | [] => pure ()
