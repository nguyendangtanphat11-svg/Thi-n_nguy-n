import {MessengerAidCompletion} from "./MessengerAidCompletion";
import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  request,
  isId,
} from "../community/workspace-api";

import {
  isApiError,
} from "../../services/api-error";

import "./messenger-aid-agreement.css";

type Kind = "SUPPORT" | "RESOURCE";

type AidContext = {
  kind: "support" | "resource";
  registrationId: string;
  sourceId: string;
  title: string;
  status: string;
  isOwner: boolean;
};

type Item = {
  itemId: string;
  name: string;
  quantity: string;
  unit: string;
};

type Terms = {
  title: string;
  items: Item[];
};

type Agreement = {
  id: string;
  status: "WAITING" | "AGREED" | "CANCELLED";
  version: number;
  terms: Terms;
  termsHash: string;
  termsChanged: boolean;
  myConfirmed: boolean;
  peerConfirmed: boolean;
  canConfirm: boolean;
};

type AgreementView = {
  preview: Terms;
  previewTermsHash: string;
  canCreate: boolean;
  agreement: Agreement | null;
};

const object = (
  v: unknown,
): v is Record<string, unknown> =>
  !!v &&
  typeof v === "object" &&
  !Array.isArray(v);

const validHash = (
  v: unknown,
): v is string =>
  typeof v === "string" &&
  /^[a-f0-9]{64}$/.test(v);

function isContext(v: unknown): v is AidContext {
  return object(v) &&
    (v.kind === "support" || v.kind === "resource") &&
    isId(v.registrationId) &&
    isId(v.sourceId) &&
    typeof v.title === "string" &&
    typeof v.status === "string" &&
    typeof v.isOwner === "boolean";
}

function isItem(v: unknown): v is Item {
  return object(v) &&
    isId(v.itemId) &&
    typeof v.name === "string" &&
    typeof v.unit === "string" &&
    typeof v.quantity === "string" &&
    /^[0-9]{1,9}\.[0-9]{3}$/.test(v.quantity) &&
    Number(v.quantity) > 0;
}

function parseTerms(
  v: unknown,
  context: AidContext,
  conversationId: string,
): Terms {
  if (
    !object(v) ||
    v.schemaVersion !== 1 ||
    v.kind !== context.kind.toUpperCase() ||
    v.registrationId !== context.registrationId ||
    v.sourceId !== context.sourceId ||
    v.conversationId !== conversationId ||
    typeof v.title !== "string" ||
    !Array.isArray(v.items) ||
    v.items.length < 1 ||
    v.items.length > 50 ||
    !v.items.every(isItem)
  ) {
    throw new Error("INVALID_AGREEMENT_TERMS");
  }

  return {
    title: v.title,
    items: v.items,
  };
}

function parseView(
  v: unknown,
  context: AidContext,
  id: string,
): AgreementView {
  if (
    !object(v) ||
    v.conversationId !== id ||
    v.registrationId !== context.registrationId ||
    v.kind !== context.kind.toUpperCase() ||
    !validHash(v.previewTermsHash) ||
    typeof v.canCreate !== "boolean"
  ) {
    throw new Error("INVALID_AGREEMENT_RESPONSE");
  }

  const preview = parseTerms(
    v.preview,
    context,
    id,
  );

  let agreement: Agreement | null = null;

  if (v.agreement !== null) {
    const a = v.agreement;

    if (
      !object(a) ||
      !isId(a.id) ||
      a.conversationId !== id ||
      a.registrationId !== context.registrationId ||
      a.kind !== context.kind.toUpperCase() ||
      (
        a.status !== "WAITING" &&
        a.status !== "AGREED" &&
        a.status !== "CANCELLED"
      ) ||
      typeof a.version !== "number" ||
      !Number.isInteger(a.version) ||
      a.version < 1 ||
      a.version > 4294967295 ||
      !validHash(a.termsHash) ||
      typeof a.termsChanged !== "boolean" ||
      typeof a.myConfirmed !== "boolean" ||
      typeof a.peerConfirmed !== "boolean" ||
      typeof a.canConfirm !== "boolean"
    ) {
      throw new Error("INVALID_AGREEMENT_RESPONSE");
    }

    if (
      (a.status === "AGREED" &&
        (!a.myConfirmed || !a.peerConfirmed)) ||
      (a.status === "WAITING" &&
        a.myConfirmed && a.peerConfirmed) ||
      (!a.termsChanged &&
        a.termsHash !== v.previewTermsHash)
    ) {
      throw new Error("INVALID_AGREEMENT_STATE");
    }

    agreement = {
      id: a.id,
      status: a.status,
      version: a.version,
      terms: parseTerms(a.terms, context, id),
      termsHash: a.termsHash,
      termsChanged: a.termsChanged,
      myConfirmed: a.myConfirmed,
      peerConfirmed: a.peerConfirmed,
      canConfirm: a.canConfirm,
    };
  }

  if (agreement && v.canCreate) {
    throw new Error("INVALID_AGREEMENT_STATE");
  }

  return {
    preview,
    previewTermsHash: v.previewTermsHash,
    canCreate: v.canCreate,
    agreement,
  };
}

function errorMessage(error: unknown): string {
  if (isApiError(error)) {
    if (error.status === 409) {
      return "Thông tin đã thay đổi. Vui lòng kiểm tra lại.";
    }

    if (
      error.status === 401 ||
      error.status === 403 ||
      error.status === 404
    ) {
      return "Thỏa thuận không còn khả dụng hoặc bạn không có quyền truy cập.";
    }

    if (error.status === 429) {
      return "Bạn thao tác quá nhanh. Vui lòng thử lại sau.";
    }
  }

  return "Không thể tải hoặc xác nhận thao tác. Vui lòng kiểm tra lại.";
}

function formatQuantity(quantity: string) {
  return Number(quantity).toLocaleString(
    "vi-VN",
    { maximumFractionDigits: 3 },
  );
}

function contextKey(context: AidContext) {
  return context.kind + ":" + context.registrationId;
}

// ==========================================
// AGREEMENT DETAIL
// ==========================================

function AgreementDetail({
  scope,
  id,
  context,
  revision,
}: {
  scope: string;
  id: string;
  context: AidContext;
  revision: number;
}) {
  const [data, setData] =
    useState<AgreementView | null>(null);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [readError, setReadError] = useState("");
  const [writeError, setWriteError] = useState("");

  const [refresh, setRefresh] = useState(0);

  const writeLock = useRef(false);

  const writer =
    useRef<AbortController | null>(null);

  const kind =
    context.kind.toUpperCase() as Kind;

  const endpoint =
    "/messenger/conversations/" +
    id +
    "/aid-agreements/" +
    kind +
    "/" +
    context.registrationId;

  useEffect(() => {
    const controller = new AbortController();

    setLoading(true);
    setReadError("");

    void request(
      endpoint,
      scope,
      "GET",
      undefined,
      controller.signal,
    )
      .then(value => {
        if (!controller.signal.aborted) {
          setData(parseView(value, context, id));
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setReadError(errorMessage(error));
          setData(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    endpoint,
    scope,
    revision,
    refresh,
    context.sourceId,
  ]);

  useEffect(() => {
    return () => {
      writer.current?.abort();
    };
  }, []);

  async function execute(
    action: "CREATE" | "CONFIRM",
  ) {
    if (
      writeLock.current ||
      loading ||
      !data
    ) return;

    const agreement = data.agreement;

    if (
      action === "CREATE" &&
      (!data.canCreate || agreement)
    ) return;

    if (
      action === "CONFIRM" &&
      (
        !agreement ||
        agreement.status !== "WAITING" ||
        !agreement.canConfirm ||
        agreement.myConfirmed ||
        agreement.termsChanged
      )
    ) return;

    writeLock.current = true;

    const controller = new AbortController();

    writer.current = controller;

    setBusy(true);
    setWriteError("");

    try {
      if (action === "CREATE") {
        await request(
          endpoint,
          scope,
          "POST",
          {
            expectedTermsHash:
              data.previewTermsHash,
          },
          controller.signal,
        );
      } else if (agreement) {
        await request(
          endpoint + "/confirm",
          scope,
          "POST",
          {
            expectedVersion:
              agreement.version,

            expectedTermsHash:
              agreement.termsHash,
          },
          controller.signal,
        );
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setWriteError(errorMessage(error));
      }
    } finally {
      writeLock.current = false;

      if (!controller.signal.aborted) {
        setData(null);
        setLoading(true);
        setRefresh(v => v + 1);
        setBusy(false);
      }
    }
  }

  if (!data) {
    return (
      <div
        className="ccaid-detail"
        aria-busy={loading}
      >
        {writeError &&
          <p role="alert">{writeError}</p>}

        {loading ? (
          <p role="status">
            Đang tải thỏa thuận…
          </p>
        ) : (
          <>
            <p role="alert">
              {readError}
            </p>

            <button
              type="button"
              className="ccaid-secondary"
              onClick={() =>
                setRefresh(v => v + 1)
              }
            >
              Tải lại
            </button>
          </>
        )}
      </div>
    );
  }

  const a = data.agreement;

  const terms = a?.terms ?? data.preview;

  const confirmed =
    Number(a?.myConfirmed ?? false) +
    Number(a?.peerConfirmed ?? false);

  return (
    <div className="ccaid-detail">

      <strong className="ccaid-title">
        {terms.title}
      </strong>

      <div className="ccaid-items">
        {terms.items.map(item => (
          <div
            className="ccaid-item"
            key={item.itemId}
          >
            <span>{item.name}</span>

            <strong>
              {formatQuantity(item.quantity)}
              {" "}{item.unit}
            </strong>
          </div>
        ))}
      </div>

      {a && (
        <>
          <div className="ccaid-person">
            <span>Bạn</span>

            <span className={
              a.myConfirmed
                ? "ccaid-confirmed"
                : "ccaid-waiting"
            }>
              {a.myConfirmed
                ? "✓ Đã xác nhận"
                : "Chưa xác nhận"}
            </span>
          </div>

          <div className="ccaid-person">
            <span>Người còn lại</span>

            <span className={
              a.peerConfirmed
                ? "ccaid-confirmed"
                : "ccaid-waiting"
            }>
              {a.peerConfirmed
                ? "✓ Đã xác nhận"
                : "Chưa xác nhận"}
            </span>
          </div>

          <progress
            className="ccaid-progress"
            value={confirmed}
            max={2}
            aria-label="Số người đã xác nhận"
          />

          <small>
            {confirmed}/2 người đã xác nhận
          </small>
        </>
      )}

      {writeError &&
        <p className="ccaid-error" role="alert">
          {writeError}
        </p>
      }

      {a?.termsChanged ? (
        <p className="ccaid-error" role="alert">
          Nội dung hỗ trợ đã thay đổi.
          Không thể tiếp tục xác nhận.
        </p>
      ) : a?.status === "AGREED" ? (
        <div className="ccaid-success">
          ✓ Hai bên đã thống nhất
        </div>
      ) : a?.status === "CANCELLED" ? (
        <div className="ccaid-muted">
          Thỏa thuận đã hủy
        </div>
      ) : a?.myConfirmed ? (
        <div className="ccaid-muted">
          Đang chờ người còn lại xác nhận
        </div>
      ) : a ? (
        <button
          type="button"
          className="ccaid-primary"
          disabled={busy || loading || !a.canConfirm}
          onClick={() => void execute("CONFIRM")}
        >
          {busy
            ? "Đang xử lý…"
            : "Tôi đồng ý nội dung hỗ trợ"}
        </button>
      ) : (
        <button
          type="button"
          className="ccaid-primary"
          disabled={busy || loading || !data.canCreate}
          onClick={() => void execute("CREATE")}
        >
          {busy
            ? "Đang xử lý…"
            : "Tạo thỏa thuận"}
        </button>
      )}

      {a?.status === "AGREED" && (
        <MessengerAidCompletion
          key={a.id + ":" + a.termsHash}
          scope={scope}
          target={{
            conversationId:id,
            registrationId:context.registrationId,
            sourceId:context.sourceId,
            agreementId:a.id,
            termsHash:a.termsHash,
            kind,
            isOwner:context.isOwner
          }}
          terms={a.terms.items}
          revision={revision}
          disabled={loading || busy}
        />
      )}

      <small className="ccaid-note">
        Chỉ xác nhận nội dung hỗ trợ.
        Chưa xác nhận đã nhận vật phẩm.
      </small>

    </div>
  );
}

// ==========================================
// SHARED MESSENGER CONTEXT
// ==========================================

export function MessengerAidContext({
  scope,
  id,
  revision,
}: {
  scope: string;
  id: string;
  revision: number;
}) {
  const [items, setItems] =
    useState<AidContext[]>([]);

  const [open, setOpen] = useState(false);

  const [selected, setSelected] =
    useState("");

  const [hasMore, setHasMore] =
    useState(false);

  useEffect(() => {
    const controller = new AbortController();

    if (!isId(id)) {
      setItems([]);
      return;
    }

    void request(
      "/messenger/conversations/" +
        id + "/aid-context",
      scope,
      "GET",
      undefined,
      controller.signal,
    )
      .then(value => {
        if (controller.signal.aborted) return;

        if (
          !object(value) ||
          value.conversationId !== id ||
          !Array.isArray(value.items) ||
          value.items.length > 10 ||
          !value.items.every(isContext) ||
          typeof value.hasMore !== "boolean"
        ) {
          throw new Error("INVALID_AID_CONTEXT");
        }

        setItems(
          value.items.filter(
            item => item.status === "APPROVED",
          ),
        );

        setHasMore(value.hasMore);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setItems([]);
          setHasMore(false);
          setOpen(false);
        }
      });

    return () => controller.abort();
  }, [scope, id, revision]);

  const active =
    items.find(
      item => contextKey(item) === selected,
    ) ?? items[0];

  if (!active) return null;

  return (
    <section
      className="ccaid-panel"
      aria-label="Thỏa thuận tương trợ"
    >
      <button
        type="button"
        className="ccaid-header"
        aria-expanded={open}
        onClick={() => setOpen(v => !v)}
      >
        <span
          className="ccaid-icon"
          aria-hidden="true"
        >
          🤝
        </span>

        <span className="ccaid-heading">
          <strong>Thỏa thuận tương trợ</strong>
          <small>
            {items.length === 1
              ? active.title
              : items.length + " đăng ký tương trợ"}
          </small>
        </span>

        <span aria-hidden="true">
          {open ? "⌃" : "⌄"}
        </span>
      </button>

      {open && (
        <>
          {items.length > 1 && (
            <select
              className="ccaid-select"
              aria-label="Chọn đăng ký tương trợ"
              value={contextKey(active)}
              onChange={e =>
                setSelected(e.target.value)
              }
            >
              {items.map(item => (
                <option
                  key={contextKey(item)}
                  value={contextKey(item)}
                >
                  {item.title}
                </option>
              ))}
            </select>
          )}

          <AgreementDetail
            key={
              scope + ":" + id + ":" +
              contextKey(active)
            }
            scope={scope}
            id={id}
            context={active}
            revision={revision}
          />

          {hasMore && (
            <small className="ccaid-note">
              Còn đăng ký khác trong Hoạt động của tôi.
            </small>
          )}
        </>
      )}
    </section>
  );
}