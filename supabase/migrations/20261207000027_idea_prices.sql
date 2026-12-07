-- Willingness to pay: each owner who said yes may name a monthly price in somoni. One entry per yes at most.
-- The Building gate stays at three yes; prices inform, they do not gate.
alter table ideas
  add column yes_prices numeric[] not null default '{}',
  add constraint ideas_yes_prices_valid check (
    cardinality(yes_prices) <= owners_yes
    and array_position(yes_prices, null) is null
    and 0 <= all(yes_prices)
    and 1000000 >= all(yes_prices)
  );
