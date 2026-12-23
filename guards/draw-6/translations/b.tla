---- MODULE b ----
EXTENDS Declaration

Start == [g \in Group |-> [w |-> Missing, r |-> Missing]]

Legal(s, e) ==
  CASE e.event = "place_winner" -> TRUE
    [] e.event = "place_runner_up" -> TRUE
    [] OTHER -> FALSE

After(s, e) ==
  CASE e.event = "place_winner" ->
         [s EXCEPT ![e.group] = [
           w |-> e.half,
           r |-> IF s[e.group].r = e.half THEN Missing ELSE s[e.group].r
         ]]
    [] e.event = "place_runner_up" ->
         IF s[e.group].w # Missing /\ e.half # s[e.group].w
           THEN [s EXCEPT ![e.group].r = e.half]
           ELSE s
    [] OTHER -> s

Effect(s, e) ==
  CASE e.event = "place_winner" ->
         [
           winnerHalf |-> e.half,
           runnerUpHalf |-> IF s[e.group].r = e.half THEN Missing ELSE s[e.group].r,
           runnerUpCleared |-> (s[e.group].r = e.half)
         ]
    [] e.event = "place_runner_up" ->
         [
           accepted |-> (s[e.group].w # Missing /\ e.half # s[e.group].w),
           runnerUpHalf |-> IF s[e.group].w # Missing /\ e.half # s[e.group].w
                              THEN e.half
                              ELSE s[e.group].r
         ]
    [] OTHER -> Missing

When(e) ==
  CASE e.event = "place_winner" -> TRUE
    [] e.event = "place_runner_up" -> TRUE
    [] OTHER -> FALSE

While(s, e) ==
  CASE e.event = "place_winner" -> s[e.group].w # Missing
    [] e.event = "place_runner_up" -> s[e.group].w # Missing
    [] OTHER -> FALSE

Shall(s, e, f) ==
  CASE e.event = "place_winner" ->
         IF s[e.group].r = e.half
           THEN f.winnerHalf = e.half /\ f.runnerUpCleared /\ f.runnerUpHalf = Missing
           ELSE f.winnerHalf = e.half /\ ~f.runnerUpCleared /\ f.runnerUpHalf = s[e.group].r
    [] e.event = "place_runner_up" ->
         IF s[e.group].w # Missing /\ e.half # s[e.group].w
           THEN f.accepted /\ f.runnerUpHalf = e.half
           ELSE ~f.accepted /\ f.runnerUpHalf = s[e.group].r
    [] OTHER -> TRUE
====
