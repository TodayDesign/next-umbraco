import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChevronsUpDownIcon } from "lucide-react";

import { Button } from "./button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "./collapsible";

const meta = {
  component: Collapsible,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/Collapsible",
} satisfies Meta<typeof Collapsible>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <Collapsible {...args} className="flex w-80 flex-col gap-2">
      <div className="flex items-center justify-between gap-4">
        <span className="font-medium text-sm">Recent branches</span>
        <CollapsibleTrigger render={<Button size="icon-sm" variant="ghost" />}>
          <ChevronsUpDownIcon />
          <span className="sr-only">Toggle</span>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className="flex flex-col gap-2 text-muted-foreground text-sm">
        <div className="rounded-md border px-2.5 py-2">feat/base-nova</div>
        <div className="rounded-md border px-2.5 py-2">fix/storybook</div>
      </CollapsibleContent>
    </Collapsible>
  ),
};

export const DefaultOpen: Story = {
  args: {
    defaultOpen: true,
  },
  render: Default.render,
};
