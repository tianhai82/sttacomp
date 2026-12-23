---- MODULE b ----
EXTENDS Declaration

Start == [remaining |-> {}]

Legal(s, e) == TRUE

After(s, e) ==
  CASE e.event = "seed" -> [remaining |-> e.pool]
    [] e.event = "release_next" /\ s.remaining = {} -> s
    [] e.event = "release_next" /\ s.remaining # {} ->
         [remaining |-> s.remaining \ {SlotFirst(s.remaining)}]
    [] OTHER -> s

Effect(s, e) ==
  CASE e.event = "seed" -> <<>>
    [] e.event = "release_next" /\ s.remaining = {} ->
         [drawPositionsSlot |-> Missing, doDrawSlot |-> Missing]
    [] e.event = "release_next" /\ s.remaining # {} ->
         [drawPositionsSlot |-> SlotFirst(s.remaining),
          doDrawSlot |-> SlotFirst(s.remaining)]
    [] OTHER -> <<>>

When(e) == e.event = "release_next"

While(s, e) == s.remaining # {}

Shall(s, e, f) ==
  f.drawPositionsSlot = f.doDrawSlot /\
  f.drawPositionsSlot = SlotFirst(s.remaining)
====
