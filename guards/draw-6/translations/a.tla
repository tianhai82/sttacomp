---- MODULE a ----
EXTENDS Declaration

Start ==
  [winner |-> [g \in Group |-> Missing],
   runnerUp |-> [g \in Group |-> Missing]]

Legal(s, e) == TRUE

After(s, e) ==
  CASE e.event = "place_winner" ->
         [s EXCEPT !.winner[e.group] = e.half,
                   !.runnerUp[e.group] =
                     IF s.runnerUp[e.group] = e.half
                       THEN Missing
                       ELSE s.runnerUp[e.group]]
    [] e.event = "place_runner_up" ->
         IF s.winner[e.group] # Missing /\ e.half # s.winner[e.group]
           THEN [s EXCEPT !.runnerUp[e.group] = e.half]
           ELSE s
    [] OTHER -> s

Effect(s, e) ==
  CASE e.event = "place_winner" ->
         [winnerHalf |-> e.half,
          runnerUpHalf |->
            IF s.runnerUp[e.group] = e.half
              THEN Missing
              ELSE s.runnerUp[e.group],
          runnerUpCleared |-> (s.runnerUp[e.group] = e.half)]
    [] e.event = "place_runner_up" ->
         IF s.winner[e.group] # Missing /\ e.half # s.winner[e.group]
           THEN [accepted |-> TRUE, runnerUpHalf |-> e.half]
           ELSE [accepted |-> FALSE, runnerUpHalf |-> s.runnerUp[e.group]]
    [] OTHER -> [accepted |-> FALSE, runnerUpHalf |-> Missing]

When(e) == e.event \in {"place_winner", "place_runner_up"}

While(s, e) == s.winner[e.group] # Missing

Shall(s, e, f) ==
  CASE e.event = "place_winner" ->
         f.winnerHalf = e.half
         /\ IF s.runnerUp[e.group] = e.half
              THEN f.runnerUpHalf = Missing /\ f.runnerUpCleared = TRUE
              ELSE f.runnerUpHalf = s.runnerUp[e.group] /\ f.runnerUpCleared = FALSE
    [] e.event = "place_runner_up" ->
         IF e.half # s.winner[e.group]
           THEN f.accepted = TRUE /\ f.runnerUpHalf = e.half
           ELSE f.accepted = FALSE /\ f.runnerUpHalf = s.runnerUp[e.group]
    [] OTHER -> TRUE
====
