function plainQuotes(text: string): string {
  return text.replace(/["\u2018\u2019\u201c\u201d]/g, "'");
}

/**
 * The failures this host raises itself, before or around a call.
 *
 * A tool answer is written by the Rust server and carries the code its producer decided where the
 * condition was checked; those codes are listed in `docs/ARCHITECTURE.md` 7.6 and are not this union.
 */
type ErrorCode =
  | "E_MODE_FORBIDDEN"
  | "E_PACKAGE_FORBIDDEN" // The three allowlist dimensions of `IAdtMcpAllowListConfig` besides the package list.
  | "E_DESTINATION_FORBIDDEN"
  | "E_TRANSPORT_FORBIDDEN"
  | "E_NAMESPACE_FORBIDDEN"
  // `policy.requireConfirm` is on and a destructive call did not repeat its target in `confirm`.
  // Distinct from E_INVALID_ARGUMENT (a confirm that names something else): the remedy is to pass
  // the parameter at all, not to correct a wrong value.
  | "E_CONFIRM_REQUIRED"
  // The object-name dimension: `policy.writeObjects` refused what a create, a change or a delete
  // would have addressed. Its own code because the remedy differs from the package list's.
  | "E_OBJECT_FORBIDDEN"
  | "E_CAPABILITY_DISABLED"
  | "E_CAPABILITY_MISSING"
  // The **path** is not in this system's discovery document. Distinct from E_CAPABILITY_MISSING:
  // that one means the release lacks a feature and nothing can be done, while this one means the
  // caller named something the system never advertised, which is usually a typo or a wrong system.
  | "E_NOT_ADVERTISED"
  | "E_LOCKED"
  | "E_TRANSPORT_REQUIRED"
  // The object is already recorded in an **open** request, and that request is the only one the
  // organiser will accept it in (`EXISTING_REQ_ONLY`). Distinct from E_TRANSPORT_REQUIRED: a request
  // *was* given, it is just not the one holding the object - which is how a second request gets
  // created for an object that already has one.
  | "E_TRANSPORT_LOCKED"
  | "E_TRANSPORT_CONSENT"
  // The object is still locked in a request that **no longer exists** (`TK 117`): the organiser's lock
  // entry (`TLOCK`) outlived the request, so no number can carry the change and every write into the
  // object is refused. Distinct from E_TRANSPORT_LOCKED because the remedy differs: there is no request
  // to pass, the entry has to be removed in the system (SE16 on `TLOCK`, SAP note 999668).
  | "E_TRANSPORT_ORPHAN"
  // The number is **released** (`E070-TRSTATUS` not `D`): it cannot take an object any more. Every
  // change requirement gets its own request; a released one is never reused.
  | "E_TRANSPORT_RELEASED"
  // The request is open and mine but carries no open task of mine, and creating one did not work: a
  // task has to exist before an object can be recorded in it.
  | "E_TRANSPORT_TASK"
  | "E_VERIFY_MISMATCH"
  // The in-system bridge module was replaced between the check and the call, so the operation ran on
  // the generation before it and was **not** repeated: a replay is how a create runs twice.
  | "E_BRIDGE_STALE"
  | "E_BRIDGE_INSTALL"
  // A delete the system refused because other objects still use this one, with those objects named
  // ("Used by N other DDIC objects" names none of them). The remedy is an order, not a retry.
  | "E_DEPENDENCY"
  | "E_CHECK_FAILED"
  | "E_ACTIVATION_FAILED"
  | "E_NOT_FOUND"
  | "E_OBJECT_NOT_READY"
  | "E_TRACE_INCOMPLETE"
  | "E_UNIT_PROHIBITED"
  | "E_SESSION_EXPIRED"
  | "E_SAP_DUMP"
  | "E_TIMEOUT"
  | "E_RATE_LIMITED"
  | "E_AUTH"
  | "E_INVALID_ARGUMENT"
  | "E_RANGE_TOO_LARGE"
  | "E_UNSUPPORTED"
  | "E_INTERNAL"
  | "E_SAP"
  | "E_NETWORK";

interface AtlasErrorShape {
  ok: false;
  code: ErrorCode;
  message: string;
  nextAction?: string;
  details?: Record<string, unknown>;
}

export class AtlasError extends Error {
  readonly code: ErrorCode;
  readonly nextAction?: string;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode,
    message: string,
    nextAction?: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "AtlasError";
    this.code = code;
    this.nextAction = nextAction;
    this.details = details;
  }

  toShape(): AtlasErrorShape {
    const shape: AtlasErrorShape = {
      ok: false,
      code: this.code,
      message: plainQuotes(this.message),
    };
    if (this.nextAction) shape.nextAction = plainQuotes(this.nextAction);
    if (this.details) shape.details = this.details;
    return shape;
  }
}

function isAtlasError(error: unknown): error is AtlasError {
  return error instanceof AtlasError;
}

/** Renders any thrown value as the JSON body a tool returns with isError. */
export function toErrorShape(error: unknown): AtlasErrorShape {
  if (isAtlasError(error)) return error.toShape();
  const message = error instanceof Error ? error.message : String(error);
  // A plain error never left this process: it is a defect here, not an answer from the ABAP system.
  // `E_SAP` would send a model looking at the system for something this server did.
  return {
    ok: false,
    code: "E_INTERNAL",
    message: `internal error: ${plainQuotes(message)}`,
    nextAction:
      "This is a defect in abap-atlas, not an SAP answer. Retry once; if it repeats, report the tool name and details.",
  };
}
