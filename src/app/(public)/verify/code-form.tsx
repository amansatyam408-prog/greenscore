import { Button } from "@/components/ui/button";
import { inputClass } from "@/components/ui/field";

export function CodeForm({ code = "" }: { code?: string }) {
  return (
    <form action="/verify" className="mt-6 flex max-w-lg flex-wrap items-end gap-2">
      <div className="flex-[1_1_14rem]">
        <label htmlFor="code" className="mb-1.5 block font-semibold">
          Code
        </label>
        <input
          id="code"
          name="code"
          defaultValue={code}
          placeholder="7KQ2-M9XA-04TB"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className={inputClass}
        />
      </div>
      <Button>Check</Button>
    </form>
  );
}
