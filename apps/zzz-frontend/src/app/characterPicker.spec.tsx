import { createTestSandboxStorage } from "@genshin-optimizer/common/database";
import { allCharacterKeys } from "@genshin-optimizer/zzz/consts";
import { ZzzDatabase } from "@genshin-optimizer/zzz/db";
import { fireEvent, screen } from "@testing-library/react";
import { renderPage } from "./characterTestUtils";

const total = allCharacterKeys.length;

function openPicker(
  database = new ZzzDatabase(1, createTestSandboxStorage()),
  width = 1440,
) {
  renderPage(database, "/characters", width);
  fireEvent.click(screen.getByRole("button", { name: "Add Character" }));
  return screen.getByRole<HTMLInputElement>("textbox", {
    name: "Character Name",
  });
}

it("counts available agents even on an empty roster", () => {
  const search = openPicker();
  expect(screen.getAllByText("NEW")).toHaveLength(total);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe(`${total} catalog agents`);
  // Shipped English labels and libs/zzz/stats/Data/Characters/Soldier{0Anby,11}.json
  fireEvent.change(search, { target: { value: "Soldier" } });
  expect(status.textContent).toBe(`2 of ${total} catalog agents`);
  expect(screen.getByRole("button", { name: "Attack, 2" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Fire, 1" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Electric, 1" })).toBeTruthy();
});
