import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
});

describe('App', () => {
  it('updates the group count and renders the matching controls', async () => {
    render(<App />);

    const groupSlider = screen.getByLabelText('Number of groups');
    fireEvent.change(groupSlider, { target: { value: '5' } });

    expect(groupSlider).toHaveValue('5');
    expect(screen.getByLabelText('Boundary 4')).toBeInTheDocument();
  });

  it('normalizes assigned values to integers in the UI', async () => {
    render(<App />);
    const input = screen.getAllByLabelText('Group 1 assigned value')[0];
    fireEvent.change(input, { target: { value: '1.7' } });
    fireEvent.blur(input);

    expect((input as HTMLInputElement).value).toBe('2');
  });

  it('merges groups with the same integer into one assigned summary row', async () => {
    render(<App />);

    const inputs = screen.getAllByLabelText(/assigned value/i);
    fireEvent.change(inputs[0], { target: { value: '1' } });
    fireEvent.change(inputs[3], { target: { value: '1' } });

    expect(screen.getByText('Assigned integer summaries')).toBeInTheDocument();
    expect(screen.getByText('Group 1, Group 4')).toBeInTheDocument();
  });

  it('renders multiple modal IQs for duplicated integer assignments', async () => {
    const { container } = render(<App />);

    const inputs = screen.getAllByLabelText(/assigned value/i);
    fireEvent.change(inputs[0], { target: { value: '1' } });
    fireEvent.change(inputs[3], { target: { value: '1' } });

    const mergedRow = screen.getByText('Group 1, Group 4').closest('tr');
    expect(mergedRow?.textContent).toMatch(/\d+\.\d{2}, \d+\.\d{2}/);
    expect(container.textContent).toContain('Modal IQs');
  });
});
