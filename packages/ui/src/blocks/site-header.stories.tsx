import type { Meta, StoryObj } from "@storybook/react-vite";

import { Button } from "../components/button";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "../components/navigation-menu";
import { SiteHeader } from "./site-header";

const meta = {
  component: SiteHeader,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  title: "Blocks/SiteHeader",
} satisfies Meta<typeof SiteHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  args: {
    logo: "Acme",
    logoHref: "/",
  },
  render: (args) => (
    <SiteHeader
      {...args}
      rightSlot={
        <>
          <Button variant="ghost">Sign in</Button>
          <Button>Get started</Button>
        </>
      }
    >
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
            <NavigationMenuContent className="w-64">
              <NavigationMenuLink href="#analytics">
                Analytics
              </NavigationMenuLink>
              <NavigationMenuLink href="#automation">
                Automation
              </NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink
              className={navigationMenuTriggerStyle()}
              href="#pricing"
            >
              Pricing
            </NavigationMenuLink>
          </NavigationMenuItem>
          <NavigationMenuItem>
            <NavigationMenuLink
              className={navigationMenuTriggerStyle()}
              href="#docs"
            >
              Docs
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </SiteHeader>
  ),
};

export const LogoOnly: Story = {
  args: {
    logo: "Acme",
  },
};

export const WithoutActions: Story = {
  args: {
    logo: "Acme",
  },
  render: (args) => (
    <SiteHeader {...args}>
      <NavigationMenu>
        <NavigationMenuList>
          <NavigationMenuItem>
            <NavigationMenuLink
              className={navigationMenuTriggerStyle()}
              href="#about"
            >
              About
            </NavigationMenuLink>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    </SiteHeader>
  ),
};
