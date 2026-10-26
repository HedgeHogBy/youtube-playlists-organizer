import { render, screen, fireEvent } from '@testing-library/react';
import { VirtualList, VirtualGrid } from './VirtualList';

// VirtualList component tests
// Requirements: 2.10

describe('VirtualList', () => {
  const createItems = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `item-${i}`,
      name: `Item ${i}`,
    }));

  describe('basic rendering', () => {
    it('renders all items when below virtualization threshold', () => {
      const items = createItems(50);
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />,
      );

      // All 50 items should be rendered
      expect(screen.getByTestId('item-0')).toBeInTheDocument();
      expect(screen.getByTestId('item-49')).toBeInTheDocument();
    });

    it('renders only visible items when above virtualization threshold', () => {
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
        />,
      );

      // First items should be rendered (visible + overscan)
      expect(screen.getByTestId('item-0')).toBeInTheDocument();

      // Items far down the list should not be rendered initially
      expect(screen.queryByTestId('item-100')).not.toBeInTheDocument();
    });

    it('renders items with correct height', () => {
      const items = createItems(10);
      const { container } = render(
        <VirtualList
          items={items}
          itemHeight={50}
          containerHeight={300}
          virtualizationThreshold={100}
          renderItem={(item) => <div>{item.name}</div>}
        />,
      );

      // Total height should be items * itemHeight
      const spacer = container.querySelector('[style*="height: 500px"]');
      expect(spacer).toBeInTheDocument();
    });
  });

  describe('scrolling behavior', () => {
    it('updates visible items on scroll', () => {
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
        />,
      );

      const scrollContainer = container.firstChild as HTMLElement;

      // Scroll down
      fireEvent.scroll(scrollContainer, { target: { scrollTop: 4000 } });

      // Items around scroll position should be visible
      // At scrollTop 4000 with itemHeight 40, we're at item index 100
      expect(screen.getByTestId('item-100')).toBeInTheDocument();
    });
  });

  describe('custom key extraction', () => {
    it('uses custom getItemKey function', () => {
      const items = createItems(10);
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => `custom-${item.id}`}
        />,
      );

      // Items should render correctly with custom keys
      expect(screen.getByTestId('item-0')).toBeInTheDocument();
    });
  });

  describe('edge cases', () => {
    it('handles empty items array', () => {
      const { container } = render(
        <VirtualList
          items={[]}
          itemHeight={40}
          containerHeight={400}
          renderItem={(item: { id: string }) => <div>{item.id}</div>}
        />,
      );

      // Should render container without errors
      expect(container.firstChild).toBeInTheDocument();
    });

    it('handles single item', () => {
      const items = [{ id: 'single', name: 'Single Item' }];
      render(
        <VirtualList
          items={items}
          itemHeight={40}
          containerHeight={400}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={(item) => item.id}
        />,
      );

      expect(screen.getByTestId('single')).toBeInTheDocument();
    });
  });
});

describe('VirtualGrid', () => {
  const createItems = (count: number) =>
    Array.from({ length: count }, (_, i) => ({
      id: `item-${i}`,
      name: `Item ${i}`,
    }));

  describe('basic rendering', () => {
    it('renders all items when below virtualization threshold', () => {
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
        />,
      );

      // All items should be rendered
      expect(screen.getByTestId('item-0')).toBeInTheDocument();
      expect(screen.getByTestId('item-49')).toBeInTheDocument();
    });

    it('renders items in grid layout with correct columns', () => {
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
        />,
      );

      // Should have 2 rows (8 items / 4 columns)
      const rows = container.querySelectorAll('.flex');
      // First row is the positioned content wrapper, then actual rows
      expect(rows.length).toBeGreaterThanOrEqual(2);
    });

    it('renders only visible rows when above virtualization threshold', () => {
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
        />,
      );

      // First items should be rendered
      expect(screen.getByTestId('item-0')).toBeInTheDocument();

      // Items far down should not be rendered
      expect(screen.queryByTestId('item-150')).not.toBeInTheDocument();
    });
  });

  describe('scrolling behavior', () => {
    it('updates visible items on scroll', () => {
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
        />,
      );

      const scrollContainer = container.firstChild as HTMLElement;

      // Scroll down significantly
      fireEvent.scroll(scrollContainer, { target: { scrollTop: 2000 } });

      // Items around scroll position should be visible
      // At scrollTop 2000 with rowHeight 100 + gap 10, we're around row 18
      // Row 18 starts at item index 72 (18 * 4)
      expect(screen.getByTestId('item-72')).toBeInTheDocument();
    });
  });

  describe('gap handling', () => {
    it('applies gap between items', () => {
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
        />,
      );

      // Check that rows have gap style
      const rows = container.querySelectorAll('[style*="gap: 16px"]');
      expect(rows.length).toBeGreaterThan(0);
    });
  });

  describe('edge cases', () => {
    it('handles empty items array', () => {
      const { container } = render(
        <VirtualGrid
          items={[]}
          rowHeight={100}
          containerHeight={400}
          columns={4}
          renderItem={(item: { id: string }) => <div>{item.id}</div>}
        />,
      );

      expect(container.firstChild).toBeInTheDocument();
    });

    it('handles items less than columns', () => {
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
        />,
      );

      expect(screen.getByTestId('item-0')).toBeInTheDocument();
      expect(screen.getByTestId('item-1')).toBeInTheDocument();
    });
  });

  describe('exact virtualization math, overscan boundaries, and offsets', () => {
    it('enforces exact virtualizationThreshold boundary, startIndex/endIndex overscan, and translateY offset in VirtualList', () => {
      // 1. Exact threshold boundary: 100 items with threshold = 100 -> items.length > 100 is false (not virtualized)
      const items100 = createItems(100);
      const { unmount } = render(
        <VirtualList
          items={items100}
          itemHeight={40}
          containerHeight={200}
          virtualizationThreshold={100}
          renderItem={(item, idx) => (
            <div data-testid={`exact-${idx}`}>{item.name}</div>
          )}
        />,
      );
      expect(screen.getByTestId('exact-0')).toBeInTheDocument();
      expect(screen.getByTestId('exact-99')).toBeInTheDocument();
      unmount();

      // 2. 101 items with threshold = 100 -> virtualized!
      // With itemHeight = 40, containerHeight = 200, overscan = 2:
      // At scrollTop = 0: startIndex = max(0, 0 - 2) = 0; endIndex = min(100, floor(200/40) + 2) = 7
      // So items 0..7 are rendered, item 8 is NOT rendered; offsetY = 0px
      const items101 = createItems(101);
      const { container } = render(
        <VirtualList
          items={items101}
          itemHeight={40}
          containerHeight={200}
          overscan={2}
          virtualizationThreshold={100}
          className="outer-custom"
          contentClassName="inner-custom"
          renderItem={(item, idx) => (
            <div data-testid={`virt-${idx}`}>{item.name}</div>
          )}
        />,
      );

      const scrollEl = container.firstChild as HTMLElement;
      expect(scrollEl).toHaveClass('outer-custom');
      expect(scrollEl.style.height).toBe('200px');

      const spacerEl = scrollEl.firstChild as HTMLElement;
      expect(spacerEl).toHaveClass('inner-custom');
      expect(spacerEl.style.height).toBe(`${101 * 40}px`);

      const positionedEl = spacerEl.firstChild as HTMLElement;
      expect(positionedEl.style.transform).toBe('translateY(0px)');

      expect(screen.getByTestId('virt-0')).toBeInTheDocument();
      expect(screen.getByTestId('virt-7')).toBeInTheDocument();
      expect(screen.queryByTestId('virt-8')).not.toBeInTheDocument();

      // Scroll to scrollTop = 400 (item 10):
      // startIndex = max(0, floor(400/40) - 2) = 8
      // endIndex = min(100, floor((400 + 200)/40) + 2) = 17
      // offsetY = 8 * 40 = 320px
      fireEvent.scroll(scrollEl, { target: { scrollTop: 400 } });

      expect(positionedEl.style.transform).toBe('translateY(320px)');
      expect(screen.queryByTestId('virt-7')).not.toBeInTheDocument();
      expect(screen.getByTestId('virt-8')).toBeInTheDocument();
      expect(screen.getByTestId('virt-17')).toBeInTheDocument();
      expect(screen.queryByTestId('virt-18')).not.toBeInTheDocument();
    });

    it('enforces exact row math, totalHeight with gap, translateY offset, and empty trailing cells in VirtualGrid', () => {
      // 102 items, 4 columns => rowCount = ceil(102 / 4) = 26 rows (last row has 2 items + 2 empty cells)
      // rowHeight = 100, gap = 10 => effectiveRowHeight = 110
      // totalHeight = 26 * 110 - 10 = 2850px
      const items102 = createItems(102);
      const { container } = render(
        <VirtualGrid
          items={items102}
          rowHeight={100}
          containerHeight={220}
          columns={4}
          gap={10}
          overscan={1}
          virtualizationThreshold={100}
          renderItem={(item, idx) => (
            <div data-testid={`grid-${idx}`}>{item.name}</div>
          )}
        />,
      );

      const scrollEl = container.firstChild as HTMLElement;
      const spacerEl = scrollEl.firstChild as HTMLElement;
      const positionedEl = spacerEl.firstChild as HTMLElement;

      expect(spacerEl.style.height).toBe('2850px');
      expect(positionedEl.style.transform).toBe('translateY(0px)');

      // At scrollTop = 0: startRowIndex = 0, endRowIndex = min(25, floor(220/110) + 1) = 3
      // Items 0..(4*4 - 1 = 15) are visible
      expect(screen.getByTestId('grid-0')).toBeInTheDocument();
      expect(screen.getByTestId('grid-15')).toBeInTheDocument();
      expect(screen.queryByTestId('grid-16')).not.toBeInTheDocument();

      // Scroll to bottom (scrollTop = 2640 => row 24):
      // startRowIndex = max(0, floor(2640/110) - 1) = 23 (starts at item 23 * 4 = 92)
      // endRowIndex = min(25, floor((2640 + 220)/110) + 1) = 25 (ends at item 101)
      // offsetY = 23 * 110 = 2530px
      fireEvent.scroll(scrollEl, { target: { scrollTop: 2640 } });

      expect(positionedEl.style.transform).toBe('translateY(2530px)');
      expect(screen.queryByTestId('grid-91')).not.toBeInTheDocument();
      expect(screen.getByTestId('grid-92')).toBeInTheDocument();
      expect(screen.getByTestId('grid-101')).toBeInTheDocument();

      // Last row (row 25) has 2 items (100, 101) and 2 empty placeholder cells
      // Also check marginBottom: rows before the last visible row have marginBottom: 10px, last visible row has marginBottom: 0px
      const visibleRowDivs = Array.from(positionedEl.children) as HTMLElement[];
      expect(visibleRowDivs).toHaveLength(3); // rows 23, 24, 25
      expect(visibleRowDivs[0].style.marginBottom).toBe('10px');
      expect(visibleRowDivs[1].style.marginBottom).toBe('10px');
      expect(visibleRowDivs[2].style.marginBottom).toBe('0px');
      // Row 25 should have 4 flex-1 children (2 items + 2 empty placeholders)
      expect(visibleRowDivs[2].children).toHaveLength(4);
      const itemCell = visibleRowDivs[2].children[0] as HTMLElement;
      const emptyCell = visibleRowDivs[2].children[2] as HTMLElement;
      expect(itemCell.style.minWidth).toMatch(/^0(px)?$/);
      expect(emptyCell.style.minWidth).toMatch(/^0(px)?$/);
    });

    it('enforces exact slice, Math.min, Array.from, DOM key reconciliation, and style contracts across VirtualList and VirtualGrid', () => {
      const consoleErrorSpy = vi.spyOn(console, 'error');

      // 1. VirtualList non-virtualized slice & item wrapper styles & getItemKey invocation
      const listItems10 = createItems(10);
      const listSliceSpy10 = vi.spyOn(listItems10, 'slice');
      const getItemKeyMock = vi.fn(
        (item: { id: string }, idx: number) => `${item.id}-${idx}`,
      );

      const { container: listContainer10, unmount: uList10 } = render(
        <VirtualList
          items={listItems10}
          itemHeight={45}
          containerHeight={200}
          virtualizationThreshold={100}
          renderItem={(item) => <div data-testid={item.id}>{item.name}</div>}
          getItemKey={getItemKeyMock}
        />,
      );

      expect(listSliceSpy10).toHaveBeenCalledWith(0, 10);
      expect(getItemKeyMock).toHaveBeenCalledWith(listItems10[0], 0);
      const listOuter10 = listContainer10.firstChild as HTMLElement;
      expect(listOuter10).toHaveClass('overflow-auto', 'relative');
      const firstItemWrapper = screen.getByTestId('item-0')
        .parentElement as HTMLElement;
      expect(firstItemWrapper.style.height).toBe('45px');
      uList10();

      // 2. VirtualList virtualized bottom clamping & default key preservation on scroll
      const listItems105 = createItems(105);
      const listSliceSpy105 = vi.spyOn(listItems105, 'slice');

      const { container: listContainer105, unmount: uList105 } = render(
        <VirtualList
          items={listItems105}
          itemHeight={40}
          containerHeight={120}
          overscan={0}
          virtualizationThreshold={100}
          renderItem={(item) => (
            <div data-testid={`vlist-${item.id}`}>{item.name}</div>
          )}
        />,
      );

      const listScroll105 = listContainer105.firstChild as HTMLElement;
      const item2WrapperBefore =
        screen.getByTestId('vlist-item-2').parentElement;

      // Scroll down by 1 item (scrollTop = 40 -> startIndex = 1)
      // Item 2 should keep key = 2 and preserve its wrapper DOM node
      fireEvent.scroll(listScroll105, { target: { scrollTop: 40 } });
      expect(screen.getByTestId('vlist-item-2').parentElement).toBe(
        item2WrapperBefore,
      );

      // Scroll to bottom (scrollTop = 4200 -> endIndex clamped to items.length - 1 = 104 -> slice(_, 105))
      fireEvent.scroll(listScroll105, { target: { scrollTop: 4200 } });
      expect(listSliceSpy105).toHaveBeenLastCalledWith(expect.any(Number), 105);
      uList105();

      // 3. VirtualGrid exact threshold boundary (100 items with threshold = 100 -> not virtualized)
      const gridItems100 = createItems(100);
      const { container: gridContainer100, unmount: uGrid100 } = render(
        <VirtualGrid
          items={gridItems100}
          rowHeight={50}
          containerHeight={150}
          columns={4}
          virtualizationThreshold={100}
          renderItem={(item, idx) => (
            <div data-testid={`g100-${idx}`}>{item.name}</div>
          )}
        />,
      );
      const gridScroll100 = gridContainer100.firstChild as HTMLElement;
      expect(gridScroll100).toHaveClass('overflow-auto', 'relative');
      expect(gridScroll100.style.height).toBe('150px');
      expect(screen.getByTestId('g100-0')).toBeInTheDocument();
      expect(screen.getByTestId('g100-99')).toBeInTheDocument();
      uGrid100();

      // 4. VirtualGrid non-virtualized Math.min, slice, exact row count, Array.from on full rows, and getItemKey
      const gridItems8 = createItems(8);
      const gridSliceSpy8 = vi.spyOn(gridItems8, 'slice');
      const minSpy = vi.spyOn(Math, 'min');
      const arrayFromSpy = vi.spyOn(Array, 'from');
      const gridGetKeyMock = vi.fn(
        (item: { id: string }, idx: number) => `${item.id}-${idx}`,
      );

      const { container: gridContainer8, unmount: uGrid8 } = render(
        <VirtualGrid
          items={gridItems8}
          rowHeight={80}
          containerHeight={300}
          columns={4}
          virtualizationThreshold={100}
          renderItem={(item) => (
            <div data-testid={`g8-${item.id}`}>{item.name}</div>
          )}
          getItemKey={gridGetKeyMock}
        />,
      );

      // 8 items, 4 columns => rowCount = 2, endRowIndex = 1 => Math.min(7, 7), slice(0, 8)
      expect(minSpy).toHaveBeenCalledWith(7, 7);
      expect(gridSliceSpy8).toHaveBeenCalledWith(0, 8);
      expect(gridGetKeyMock).toHaveBeenCalledWith(gridItems8[0], 0);
      // Both rows are full (row.length === columns), so Array.from for empty cells must not be called
      expect(arrayFromSpy).not.toHaveBeenCalled();
      const positionedGrid8 = (gridContainer8.firstChild as HTMLElement)
        .firstChild!.firstChild as HTMLElement;
      expect(positionedGrid8.children).toHaveLength(2);
      uGrid8();

      // 5. VirtualGrid virtualized Math.min, default key preservation for rows & items on scroll, and unique empty keys
      const gridItems101 = createItems(101);
      minSpy.mockClear();

      const { container: gridContainer101, unmount: uGrid101 } = render(
        <VirtualGrid
          items={gridItems101}
          rowHeight={100}
          containerHeight={200}
          columns={4}
          overscan={0}
          virtualizationThreshold={100}
          renderItem={(item) => (
            <div data-testid={`g101-${item.id}`}>{item.name}</div>
          )}
        />,
      );

      // 101 items, 4 columns => rowCount = 26 => Math.min called with first arg rowCount - 1 = 25
      expect(minSpy).toHaveBeenCalledWith(25, expect.any(Number));

      const gridScroll101 = gridContainer101.firstChild as HTMLElement;
      const item4CellBefore = screen.getByTestId('g101-item-4').parentElement;
      const row1Before = item4CellBefore!.parentElement;
      const item8CellBefore = screen.getByTestId('g101-item-8').parentElement;
      const row2Before = item8CellBefore!.parentElement;

      // Scroll down 1 row (scrollTop = 100 -> startRowIndex = 1)
      // Row 1 and Row 2 and their item cells should preserve their DOM nodes via stable keys
      fireEvent.scroll(gridScroll101, { target: { scrollTop: 100 } });
      expect(screen.getByTestId('g101-item-4').parentElement).toBe(
        item4CellBefore,
      );
      expect(
        screen.getByTestId('g101-item-4').parentElement!.parentElement,
      ).toBe(row1Before);
      expect(screen.getByTestId('g101-item-8').parentElement).toBe(
        item8CellBefore,
      );
      expect(
        screen.getByTestId('g101-item-8').parentElement!.parentElement,
      ).toBe(row2Before);

      // Scroll to bottom where last row has 1 item (item-100) and 3 empty cells (empty-0, empty-1, empty-2)
      fireEvent.scroll(gridScroll101, { target: { scrollTop: 2500 } });
      expect(screen.getByTestId('g101-item-100')).toBeInTheDocument();
      // No duplicate key warnings should be logged for empty placeholder cells or rows
      expect(consoleErrorSpy).not.toHaveBeenCalled();

      uGrid101();
      consoleErrorSpy.mockRestore();
      minSpy.mockRestore();
      arrayFromSpy.mockRestore();
    });
  });
});
