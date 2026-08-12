import type { Meta, StoryObj } from "@storybook/react-vite";

import { ScrollArea } from "./scroll-area";
import { Separator } from "./separator";

const tags = Array.from({ length: 30 }, (_, index) => `v1.2.0-beta.${index}`);

const meta = {
  component: ScrollArea,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/ScrollArea",
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <ScrollArea {...args} className="h-60 w-56 rounded-lg border">
      <div className="p-3">
        <h4 className="mb-3 font-medium text-sm">Tags</h4>
        {tags.map((tag) => (
          <div key={tag}>
            <div className="py-1.5 text-sm">{tag}</div>
            <Separator />
          </div>
        ))}
      </div>
    </ScrollArea>
  ),
};

export const Horizontal: Story = {
  render: (args) => (
    <ScrollArea {...args} className="w-72 rounded-lg border">
      <div className="flex gap-3 p-3">
        {tags.slice(0, 10).map((tag) => (
          <div
            className="flex size-24 shrink-0 items-center justify-center rounded-md bg-muted text-sm"
            key={tag}
          >
            {tag}
          </div>
        ))}
      </div>
    </ScrollArea>
  ),
};
