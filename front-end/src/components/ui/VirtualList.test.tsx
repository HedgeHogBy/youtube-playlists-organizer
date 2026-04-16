import { render, screen, fireEvent } from "@testing-library/react";
import { VirtualList, VirtualGrid } from "./VirtualList";

// VirtualList component tests
// Requirements: 2.10

describe("VirtualList", () => {
  const createItems = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `item-${i}`,
      name: `Item ${i}`,
    }));

  describe("basic rendering", () => {
    it("renders all items when below virtualization threshold", () => {
      const items = createItems(50);
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // All 50 items should be rendered
      expect(screen.getByTestId("item-0")).toBeInTheDocument();
      expect(screen.getByTestId("item-49")).toBeInTheDocument();
    });

    it("renders only visible items when above virtualization threshold", () => {
      const items = createItems(200);
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          overscan={3}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // First items should be rendered (visible + overscan)
      expect(screen.getByTestId("item-0")).toBeInTheDocument();
      
      // Items far down the list should not be rendered initially
      expect(screen.queryByTestId("item-100")).not.toBeInTheDocument();
    });

    it("renders items with correct height", () => {
      const items = createItems(10);
      const { container } = render(
        <VirtualList
          items={items}
          itemHeight={50}
          containerHeight={300}
          virtualizationThreshold={100}
          renderItem={(item) => <div>{item.name}</div>}
        />
      );

      // Total height should be items * itemHeight
      const spacer = container.querySelector('[style*="height: 500px"]');
      expect(spacer).toBeInTheDocument();
    });
  });

  describe("scrolling behavior", () => {
    it("updates visible items on scroll", () => {
      const items = createItems(200);
      const { container } = render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          overscan={2}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      const scrollContainer = container.firstChild as HTMLElement;
      
      // Scroll down
      fireEvent.scroll(scrollContainer, { target: { scrollTop: 4000 } });

      // Items around scroll position should be visible
      // At scrollTop 4000 with itemHeight 40, we're at item index 100
      expect(screen.getByTestId("item-100")).toBeInTheDocument();
    });
  });

  describe("custom key extraction", () => {
    it("uses custom getItemKey function", () => {
      const items = createItems(10);
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => `custom-${item.id}`}
        />
      );

      // Items should render correctly with custom keys
      expect(screen.getByTestId("item-0")).toBeInTheDocument();
    });
  });

  describe("edge cases", () => {
    it("handles empty items array", () => {
      const { container } = render(
        <VirtualList
          items={[]}
          itemHeight={40}
          containerHeight={400}
          renderItem={(item: { id: string }) => <div>{item.id}</div>}
        />
      );

      // Should render container without errors
      expect(container.firstChild).toBeInTheDocument();
    });

    it("handles single item", () => {
      const items = [{ id: "single", name: "Single Item" }];
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      expect(screen.getByTestId("single")).toBeInTheDocument();
    });
  });
});

describe("VirtualGrid", () => {
  const createItems = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `item-${i}`,
      name: `Item ${i}`,
    }));

  describe("basic rendering", () => {
    it("renders all items when below virtualization threshold", () => {
      const items = createItems(50);
      render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // All items should be rendered
      expect(screen.getByTestId("item-0")).toBeInTheDocument();
      expect(screen.getByTestId("item-49")).toBeInTheDocument();
    });

    it("renders items in grid layout with correct columns", () => {
      const items = createItems(8);
      const { container } = render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // Should have 2 rows (8 items / 4 columns)
      const rows = container.querySelectorAll(".flex");
      // First row is the positioned content wrapper, then actual rows
      expect(rows.length).toBeGreaterThanOrEqual(2);
    });

    it("renders only visible rows when above virtualization threshold", () => {
      const items = createItems(200);
      render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          virtualizationThreshold={100}
          overscan={2}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // First items should be rendered
      expect(screen.getByTestId("item-0")).toBeInTheDocument();
      
      // Items far down should not be rendered
      expect(screen.queryByTestId("item-150")).not.toBeInTheDocument();
    });
  });

  describe("scrolling behavior", () => {
    it("updates visible items on scroll", () => {
      const items = createItems(200);
      const { container } = render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          gap={10}
          virtualizationThreshold={100}
          overscan={1}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      const scrollContainer = container.firstChild as HTMLElement;
      
      // Scroll down significantly
      fireEvent.scroll(scrollContainer, { target: { scrollTop: 2000 } });

      // Items around scroll position should be visible
      // At scrollTop 2000 with rowHeight 100 + gap 10, we're around row 18
      // Row 18 starts at item index 72 (18 * 4)
      expect(screen.getByTestId("item-72")).toBeInTheDocument();
    });
  });

  describe("gap handling", () => {
    it("applies gap between items", () => {
      const items = createItems(8);
      const { container } = render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          gap={16}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      // Check that rows have gap style
      const rows = container.querySelectorAll('[style*="gap: 16px"]');
      expect(rows.length).toBeGreaterThan(0);
    });
  });

  describe("edge cases", () => {
    it("handles empty items array", () => {
      const { container } = render(
        <VirtualGrid
          items={[]}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          renderItem={(item: { id: string }) => <div>{item.id}</div>}
        />
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it("handles items less than columns", () => {
      const items = createItems(2);
      render(
        <VirtualGrid
          items={items}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />
      );

      expect(screen.getByTestId("item-0")).toBeInTheDocument();
      expect(screen.getByTestId("item-1")).toBeInTheDocument();
    });
  });
});
