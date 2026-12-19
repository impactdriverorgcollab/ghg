import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/components/uecs/UecsContext", async () => {
  const m = await import("./uecs-context-mock");
  return { useUecs: m.useUecs, UecsProvider: ({ children }: { children: unknown }) => children };
});
vi.mock("next/navigation", () => ({ usePathname: () => "/uecs", useRouter: () => ({ push: vi.fn(), replace: vi.fn() }), useSearchParams: () => new URLSearchParams() }));

import { Pager, Pill, Register, Steps, Table, Td } from "@/components/uecs/kit";
import { allow, calls, defineEntities, resetCtx, serve } from "./uecs-context-mock";

beforeEach(() => resetCtx());

describe("Pill", () => {
  it("always prints the status in words, so colour is never the only signal", () => {
    render(<Pill status="awaiting_review" />);
    expect(screen.getByText("Awaiting review")).toBeInTheDocument();
  });
  it("prints a given label instead", () => {
    render(<Pill status="pending" label="Waiting" />);
    expect(screen.getByText("Waiting")).toBeInTheDocument();
  });
});

describe("Pager", () => {
  it("is not shown when everything fits on one page", () => {
    const { container } = render(<Pager total={10} limit={50} offset={0} onChange={() => undefined} />);
    expect(container).toBeEmptyDOMElement();
  });
  it("says where you are and moves by a page", async () => {
    const change = vi.fn();
    render(<Pager total={120} limit={50} offset={50} onChange={change} />);
    expect(screen.getByText("51 to 100 of 120")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(change).toHaveBeenLastCalledWith(100);
    await userEvent.click(screen.getByRole("button", { name: "Previous" }));
    expect(change).toHaveBeenLastCalledWith(0);
  });
  it("cannot go before the start or past the end", () => {
    render(<Pager total={120} limit={50} offset={100} onChange={() => undefined} />);
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    render(<Pager total={120} limit={50} offset={0} onChange={() => undefined} />);
    expect(screen.getAllByRole("button", { name: "Previous" })[1]).toBeDisabled();
  });
});

describe("Table sorting headers", () => {
  it("tell a screen reader how the column is sorted", async () => {
    const sort = vi.fn();
    render(
      <Table caption="T" head={["Plain", { label: "Number", sort: "ascending", onSort: sort }, { label: "Date", sort: "none", onSort: () => undefined }]}>
        <tr>
          <Td>x</Td>
        </tr>
      </Table>,
    );
    expect(screen.getByRole("columnheader", { name: /Number/ })).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getByRole("columnheader", { name: /Date/ })).toHaveAttribute("aria-sort", "none");
    expect(screen.getByRole("columnheader", { name: "Plain" })).not.toHaveAttribute("aria-sort");
    await userEvent.click(screen.getByRole("button", { name: /Number/ }));
    expect(sort).toHaveBeenCalledOnce();
  });
});

describe("Steps", () => {
  it("shows only the steps that are not hidden", () => {
    render(<Steps steps={[{ key: "a", label: "Start" }, { key: "b", label: "Approve", hidden: true }]} run={async () => undefined} />);
    expect(screen.getByRole("button", { name: "Start" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument();
  });
  it("runs a step that needs nothing else straight away", async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    render(<Steps steps={[{ key: "start", label: "Start work" }]} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Start work" }));
    expect(run).toHaveBeenCalledWith("start", {});
  });
  it("asks for a note first when one is needed, and sends it", async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    render(<Steps steps={[{ key: "return", label: "Return for changes", note: "required", noteLabel: "What needs to change" }]} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Return for changes" }));
    expect(run).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText("What needs to change"), "Add the signature page");
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(run).toHaveBeenCalledWith("return", { note: "Add the signature page" });
  });
  it("can be cancelled without running", async () => {
    const run = vi.fn();
    render(<Steps steps={[{ key: "close", label: "Close it", note: "required" }]} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Close it" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();
    expect(run).not.toHaveBeenCalled();
  });
  it("shows the server's refusal in words and keeps the form open", async () => {
    const run = vi.fn().mockRejectedValue(new Error("Someone other than the person who sent it for review must approve it"));
    render(<Steps steps={[{ key: "approve", label: "Approve", note: "optional" }]} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Someone other than the person who sent it for review must approve it");
    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
  });
  it("offers a choice for a step that needs one, such as an outcome", async () => {
    const run = vi.fn().mockResolvedValue(undefined);
    render(<Steps steps={[{ key: "close", label: "Close", extra: [{ key: "outcome", label: "Outcome", type: "select", options: [{ value: "compliant", label: "Compliant" }, { value: "non_compliant", label: "Not compliant" }] }] }]} run={run} />);
    await userEvent.click(screen.getByRole("button", { name: "Close" }));
    await userEvent.selectOptions(screen.getByLabelText(/Outcome/), "non_compliant");
    await userEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(run).toHaveBeenCalledWith("close", { outcome: "non_compliant" });
  });
});

const entity = {
  name: "licences",
  label: "Licence",
  plural: "Licences",
  labelField: "number",
  canWriteWith: ["register.manage"],
  sortable: ["number", "status"],
  fields: [
    { key: "number", label: "Licence number", type: "text", required: true, list: true, filter: false, readOnly: false },
    { key: "status", label: "Status", type: "enum", required: true, list: true, filter: true, readOnly: false, options: [{ value: "active", label: "Active" }, { value: "pending", label: "Pending" }] },
    { key: "licenceId", label: "Parent", type: "ref", ref: "licences", required: false, list: true, filter: false, readOnly: false },
  ],
};
const rows = (n: number, from = 0) => Array.from({ length: n }, (_, i) => ({ id: `id-${from + i}`, number: `OML ${from + i}`, status: "active" }));
const lastList = () => [...calls].reverse().find((c) => c.method === "GET" && c.path.startsWith("/r/licences"))!.path;

describe("Register", () => {
  beforeEach(() => {
    defineEntities([entity]);
    allow("view.all", "register.manage");
  });

  it("lists the rows with the columns the server described, and the status as a pill", async () => {
    serve({ "/r/licences": { rows: rows(3), total: 3 } });
    render(<Register entity="licences" title="Licences" />);
    expect(await screen.findByText("OML 0")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: /Licence number/ })).toBeInTheDocument();
    expect(within(screen.getByRole("table")).getAllByText("Active")).toHaveLength(3);
  });

  it("says so when there is nothing, and offers to add the first", async () => {
    serve({ "/r/licences": { rows: [], total: 0 } });
    render(<Register entity="licences" title="Licences" />);
    expect(await screen.findByText(/No licences yet/)).toHaveTextContent('Use "Add licence" to create the first one');
  });

  it("shows no add or import button to someone who cannot change the register", async () => {
    allow("view.all");
    serve({ "/r/licences": { rows: rows(1), total: 1 } });
    render(<Register entity="licences" title="Licences" />);
    await screen.findByText("OML 0");
    expect(screen.queryByRole("button", { name: /Add licence/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Import/ })).not.toBeInTheDocument();
  });

  it("searches on the server and starts again from the first page", async () => {
    serve({ "/r/licences": { rows: rows(3), total: 3 } });
    render(<Register entity="licences" title="Licences" />);
    await screen.findByText("OML 0");
    await userEvent.type(screen.getByRole("searchbox"), "OML 7");
    await waitFor(() => expect(lastList()).toContain("q=OML+7"));
    expect(lastList()).toContain("offset=0");
  });

  it("filters by a choice", async () => {
    serve({ "/r/licences": { rows: rows(3), total: 3 } });
    render(<Register entity="licences" title="Licences" />);
    await screen.findByText("OML 0");
    await userEvent.selectOptions(screen.getByLabelText("Status"), "pending");
    await waitFor(() => expect(lastList()).toContain("status=pending"));
  });

  it("moves through pages", async () => {
    serve({ "/r/licences": (p: string) => (p.includes("offset=50") ? { rows: rows(10, 50), total: 60 } : { rows: rows(50), total: 60 }) });
    render(<Register entity="licences" title="Licences" />);
    await screen.findByText("OML 0");
    await userEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(await screen.findByText("OML 50")).toBeInTheDocument();
    expect(screen.getByText("51 to 60 of 60")).toBeInTheDocument();
  });

  it("sorts a plain column, then reverses it, and never offers to sort a link column", async () => {
    serve({ "/r/licences": { rows: rows(3), total: 3 } });
    render(<Register entity="licences" title="Licences" />);
    await screen.findByText("OML 0");
    expect(screen.queryByRole("button", { name: /Parent/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Licence number/ }));
    await waitFor(() => expect(lastList()).toContain("sort=number&dir=asc"));
    await userEvent.click(screen.getByRole("button", { name: /Licence number/ }));
    await waitFor(() => expect(lastList()).toContain("sort=number&dir=desc"));
    expect(screen.getByRole("columnheader", { name: /Licence number/ })).toHaveAttribute("aria-sort", "descending");
  });

  it("shows why a list could not load, and lets the person try again", async () => {
    let fail = true;
    serve({
      "/r/licences": () => {
        if (fail) throw new Error("We could not reach the server.");
        return { rows: rows(1), total: 1 };
      },
    });
    render(<Register entity="licences" title="Licences" />);
    expect(await screen.findByText("We could not reach the server.")).toBeInTheDocument();
    fail = false;
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("OML 0")).toBeInTheDocument();
  });

  it("links the first column to the detail page when there is one", async () => {
    serve({ "/r/licences": { rows: rows(1), total: 1 } });
    render(<Register entity="licences" title="Licences" detailHref={(r) => `/uecs/licences/${r.id}`} />);
    const link = await screen.findByRole("link", { name: "OML 0" });
    expect(within(link.closest("tr")!).getAllByRole("cell").length).toBeGreaterThan(1);
    expect(link).toHaveAttribute("href", "/uecs/licences/id-0");
  });
});
