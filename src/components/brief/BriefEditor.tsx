import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CopyButton, DownloadButton, Section, Tag } from "./parts";
import { briefMarkdown, briefText, confirmedIn, type Draft } from "@/lib/draft";
import { CATEGORIES, LABELS, type Category, type Item } from "@/lib/verify";

type Change = (fn: (d: Draft) => Draft) => void;

function BriefItem({ item, change }: { item: Item; change: Change }) {
  const [editing, setEditing] = useState<string | null>(null);

  const save = () => {
    const text = editing?.trim();
    if (text && text !== item.text) {
      change((d) => ({
        ...d,
        items: d.items.map((i) =>
          i.id === item.id ? { ...i, text, ...(i.source === "user" ? {} : { edited: true }) } : i,
        ),
      }));
    }
    setEditing(null);
  };

  if (editing !== null) {
    return (
      <li className="flex flex-wrap items-center gap-2">
        <Input
          aria-label="Edit item"
          className="min-w-40 flex-1"
          value={editing}
          autoFocus
          onChange={(e) => setEditing(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && save()}
        />
        <Button type="button" size="sm" onClick={save}>
          Save
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
          Cancel
        </Button>
      </li>
    );
  }

  return (
    <li className="flex flex-wrap items-center gap-2 text-sm">
      <span className="min-w-0 break-words">{item.text}</span>
      {item.edited && <Tag>Edited by user</Tag>}
      {item.source === "user" && <Tag>Added by user</Tag>}
      <span className="ml-auto flex gap-1">
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(item.text)}>
          Edit
        </Button>
        <Button
          type="button"
          size="sm"
          variant="ghost"
          onClick={() => change((d) => ({ ...d, items: d.items.filter((i) => i.id !== item.id) }))}
        >
          Delete
        </Button>
      </span>
    </li>
  );
}

function AddItem({ change }: { change: Change }) {
  const [category, setCategory] = useState<Category>("goal");
  const [text, setText] = useState("");

  const add = () => {
    const value = text.trim();
    if (!value) return;
    const item: Item = {
      id: `user-${Date.now()}`,
      category,
      status: "confirmed",
      text: value,
      source: "user",
    };
    change((d) => ({ ...d, items: [...d.items, item] }));
    setText("");
  };

  return (
    <div className="mt-5 rounded-md border border-dashed border-input p-3">
      <h3 className="text-sm font-semibold">Add confirmed item</h3>
      <p className="mb-2 text-xs text-muted-foreground">
        Add only what the client has actually confirmed
      </p>
      <div className="flex flex-wrap gap-2">
        <Select value={category} onValueChange={(v) => setCategory(v as Category)}>
          <SelectTrigger className="w-48" aria-label="Category">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CATEGORIES.map((c) => (
              <SelectItem key={c} value={c}>
                {LABELS[c]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          aria-label="Confirmed item text"
          placeholder="What the client confirmed"
          className="min-w-40 flex-1"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && add()}
        />
        <Button type="button" onClick={add} disabled={!text.trim()}>
          Add
        </Button>
      </div>
    </div>
  );
}

export function BriefEditor({ draft, change }: { draft: Draft; change: Change }) {
  const checklist = confirmedIn(draft.items, "deliverable", "features");

  return (
    <Section
      title="Draft Brief and Deliverables Checklist"
      action={
        <div className="flex flex-wrap gap-2">
          <CopyButton label="Copy Brief & Checklist" getText={() => briefText(draft.items)} />
          <DownloadButton
            label="Download Brief (.md)"
            filename="briefready-draft.md"
            getText={() => briefMarkdown(draft.items)}
          />
        </div>
      }
    >
      <dl className="space-y-3">
        {CATEGORIES.map((category) => {
          const own = confirmedIn(draft.items, category);
          return (
            <div key={category} className="grid gap-1 sm:grid-cols-[11rem_minmax(0,1fr)]">
              <dt className="text-sm font-semibold">{LABELS[category]}</dt>
              <dd>
                {own.length ? (
                  <ul className="space-y-1">
                    {own.map((item) => (
                      <BriefItem key={item.id} item={item} change={change} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm italic text-muted-foreground">To be confirmed</p>
                )}
              </dd>
            </div>
          );
        })}
      </dl>

      <h3 className="mb-2 mt-5 border-t border-border pt-4 text-sm font-semibold">
        Deliverables checklist
      </h3>
      {checklist.length ? (
        <ul className="space-y-2">
          {checklist.map((item) => (
            <li key={item.id} className="flex items-center gap-2 text-sm">
              <Checkbox
                id={`check-${item.id}`}
                checked={item.done ?? false}
                onCheckedChange={(checked) =>
                  change((d) => ({
                    ...d,
                    items: d.items.map((i) =>
                      i.id === item.id ? { ...i, done: checked === true } : i,
                    ),
                  }))
                }
              />
              <label htmlFor={`check-${item.id}`}>{item.text}</label>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm italic text-muted-foreground">To be confirmed</p>
      )}

      <AddItem change={change} />
    </Section>
  );
}
