---- MODULE a ----
EXTENDS Declaration

Start == {}

Legal(s, e) == TRUE

After(s, e) ==
  CASE e.event = "seed" -> e.pool
    [] e.event = "release_next" /\ s = {} -> {}
    [] e.event = "release_next" /\ s # {} -> s \ {SlotFirst(s)}
    [] OTHER -> s

Effect(s, e) ==
  CASE e.event = "seed" -> <<>>
    [] e.event = "release_next" /\ s = {} ->
         [drawPositionsSlot |-> Missing, doDrawSlot |-> Missing]
    [] e.event = "release_next" /\ s # {} ->
         [drawPositionsSlot |-> SlotFirst(s), doDrawSlot |-> SlotFirst(s)]
    [] OTHER -> <<>>

When(e) == e.event = "release_next"

While(s, e) == s # {}

Shall(s, e, f) ==
  f.drawPositionsSlot = f.doDrawSlot /\ f.drawPositionsSlot = SlotFirst(s)
====
