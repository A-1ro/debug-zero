import { describe, it, expect } from "vitest";
import { RoomService } from "../../src/server/room/RoomService";
import { RoomRepository } from "../../src/server/room/RoomRepository";

function makeService() {
  return new RoomService(new RoomRepository());
}

describe("RoomService.createRoom", () => {
  it("adopts the provided roomId as room.id (must match the joinable/DO id)", () => {
    const svc = makeService();
    const result = svc.createRoom({
      roomId: "ABCD1234",
      hostId: "host-1",
      hostName: "Alice",
      ruleSetId: "basic",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      // Regression: previously createRoom generated a fresh 6-char id, so the
      // broadcast/displayed id diverged from the URL id and the room was
      // unreachable by the id its own host saw.
      expect(result.value.id).toBe("ABCD1234");
      expect(result.value.hostPlayerId).toBe("host-1");
      expect(result.value.players).toHaveLength(1);
      expect(result.value.players[0]).toMatchObject({
        id: "host-1",
        name: "Alice",
        role: "player",
        connectionStatus: "connected",
      });
    }
  });

  it("lets a second player join by the same id the host created", () => {
    const svc = makeService();
    const created = svc.createRoom({
      roomId: "ROOM0001",
      hostId: "host-1",
      hostName: "Alice",
      ruleSetId: "basic",
    });
    expect(created.ok).toBe(true);

    const joined = svc.joinRoom({
      roomId: "ROOM0001",
      playerId: "guest-2",
      playerName: "Bob",
    });
    expect(joined.ok).toBe(true);
    if (joined.ok) {
      expect(joined.value.id).toBe("ROOM0001");
      expect(joined.value.players.map((p) => p.id)).toEqual(["host-1", "guest-2"]);
    }
  });
});

describe("RoomService.getPlayerStrategies", () => {
  it("rejects a player who has not selected a strategy", () => {
    const svc = makeService();
    svc.createRoom({
      roomId: "ROOM0002",
      hostId: "host-1",
      hostName: "Alice",
      ruleSetId: "basic",
    });

    const result = svc.getPlayerStrategies("ROOM0002");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("SESSION_STRATEGY_NOT_SELECTED");
    }
  });

  it("does not treat an Object.prototype key as a selected strategy (prototype pollution guard)", () => {
    // Regression: a WebSocket-supplied senderId of "constructor"/"toString"/etc.
    // used to satisfy `!strategies[pid]` via inherited Object.prototype members,
    // bypassing the "has this player picked a strategy" check without ever
    // calling selectStrategy(). Object.hasOwn must gate the lookup.
    const svc = makeService();
    svc.createRoom({
      roomId: "constructor",
      hostId: "constructor",
      hostName: "Eve",
      ruleSetId: "basic",
    });

    const result = svc.getPlayerStrategies("constructor");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errorCode).toBe("SESSION_STRATEGY_NOT_SELECTED");
    }
  });

  it("accepts a player once they actually selected a strategy", () => {
    const svc = makeService();
    svc.createRoom({
      roomId: "ROOM0003",
      hostId: "host-1",
      hostName: "Alice",
      ruleSetId: "basic",
    });
    svc.selectStrategy({ roomId: "ROOM0003", playerId: "host-1", strategyId: "aggressive" });

    const result = svc.getPlayerStrategies("ROOM0003");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual([{ playerId: "host-1", strategyId: "aggressive" }]);
    }
  });
});
