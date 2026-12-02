/// @vitest-environment jsdom
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { describe, it, expect, afterEach } from "vitest";
import { UserList, type UserRow } from "./UserList";

const BASE: UserRow = {
  id: "maria",
  email: "maria@joespizza.com",
  name: "Maria Lopez",
  joinedOn: "Nov 2",
  qrCount: 5,
  plans: [
    { plan: "assisted", count: 2 },
    { plan: "basic", count: 1 },
  ],
  sponsored: false,
  banned: false,
  admin: false,
  tester: false,
  you: false,
};

const USERS: UserRow[] = [
  BASE,
  { ...BASE, id: "sam", email: "sam@bluebarber.com", name: "Sam Okafor", qrCount: 1, plans: [], banned: true, tester: true },
];

afterEach(cleanup);

describe("UserList", () => {
  it("shows each user's QR count and plan badges", () => {
    render(<UserList users={USERS} />);
    expect(screen.getByText("5 QRs")).toBeTruthy();
    expect(screen.getByText("Assisted ×2")).toBeTruthy();
    expect(screen.getByText("Basic")).toBeTruthy();
    expect(screen.getByText("Banned")).toBeTruthy();
    expect(screen.getByText("Tester")).toBeTruthy();
  });

  it("filters by name or email", () => {
    render(<UserList users={USERS} />);
    const search = screen.getByLabelText("Search users");

    fireEvent.change(search, { target: { value: "okafor" } });
    expect(screen.queryByText("maria@joespizza.com")).toBeNull();
    expect(screen.getByText("sam@bluebarber.com")).toBeTruthy();

    fireEvent.change(search, { target: { value: "JOESPIZZA" } });
    expect(screen.getByText("maria@joespizza.com")).toBeTruthy();
    expect(screen.queryByText("sam@bluebarber.com")).toBeNull();
  });
});
