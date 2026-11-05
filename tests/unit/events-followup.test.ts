import { test } from "node:test";
import assert from "node:assert/strict";
import { searchRelatives } from "../../src/features/events/relative-search.ts";
import { validateEventInput } from "../../src/features/events/validation.ts";

test("relative picker finds full names and nicknames without Vietnamese accents", () => {
  const people = [
    { fullName: "Đặng Hạnh", nickname: "Bé Bông" },
    { fullName: "Nguyễn Mai", nickname: "Mèo nhỏ" },
  ];
  assert.deepEqual(searchRelatives(people, "dang hanh"), [people[0]]);
  assert.deepEqual(searchRelatives(people, "be bong"), [people[0]]);
  assert.deepEqual(searchRelatives(people, "MEO NHO"), [people[1]]);
});

test("event creation requires an explicit type", () => {
  assert.equal(validateEventInput({ title: "Ngày đặc biệt", date: { recurrenceType: "ONE_TIME", solarDate: "2026-11-03" } }), "Loại dịp là bắt buộc.");
});
