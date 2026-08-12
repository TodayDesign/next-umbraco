import type { Meta, StoryObj } from "@storybook/react-vite";

import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "./navigation-menu";

const components = [
  {
    description: "A modal dialog that interrupts the user with content.",
    href: "#dialog",
    title: "Dialog",
  },
  {
    description: "Displays rich content in a portal, triggered by a button.",
    href: "#popover",
    title: "Popover",
  },
  {
    description: "A set of layered sections of content.",
    href: "#tabs",
    title: "Tabs",
  },
];

const meta = {
  component: NavigationMenu,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  title: "Components/NavigationMenu",
} satisfies Meta<typeof NavigationMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: (args) => (
    <NavigationMenu {...args}>
      <NavigationMenuList>
        <NavigationMenuItem>
          <NavigationMenuTrigger>Components</NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid w-80 gap-1">
              {components.map((component) => (
                <li key={component.title}>
                  <NavigationMenuLink href={component.href}>
                    <div className="font-medium">{component.title}</div>
                    <div className="text-muted-foreground">
                      {component.description}
                    </div>
                  </NavigationMenuLink>
                </li>
              ))}
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuLink href="#docs">Docs</NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  ),
};
