import { fireEvent, render, screen, within } from '@testing-library/react';
import CircularBuy from '../CircularBuy';
import GamePromo from '../GamePromo';

describe('Homepage actions', () => {
  it('links the named token badge to the buy page', () => {
    render(<CircularBuy />);
    const buy = screen.getByRole('link', { name: 'Buy Lil Turtle ($LILTURTLE)' });
    expect(buy).toHaveAttribute('href', '/buy');
    expect(buy).toHaveTextContent('LIL TURTLE • $LILTURTLE');
  });

  it('wraps gallery navigation and supports keyboard and thumbnail selection', () => {
    render(<GamePromo />);
    const shot = (n: number) => screen.getByRole('button', { name: `Show screenshot ${n}` });
    expect(shot(1)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByLabelText('Previous screenshot'));
    expect(shot(4)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.keyDown(shot(4), { key: 'ArrowRight' });
    expect(shot(1)).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(shot(2));
    const preview = within(screen.getByRole('figure'));
    expect(preview.getByRole('img')).toHaveAccessibleName(/Bowler or Wizard/);
    expect(screen.getByRole('link', { name: 'Play Turbo Shell' })).toHaveAttribute('href', '/play');
  });
});
