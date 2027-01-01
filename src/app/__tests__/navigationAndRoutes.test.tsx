import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '@/app/AppProviders';
import { AppRouter } from '@/app/Router';

function renderAtRoute(initialEntry: string) {
  return render(
    <MemoryRouter
      initialEntries={[initialEntry]}
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
    >
      <AppProviders>
        <AppRouter />
      </AppProviders>
    </MemoryRouter>
  );
}

describe('LANDX 16 routes and Kurla East / Kurla West Pilot workflows', () => {
  const routesToVerify: Array<{ path: string; heading: RegExp }> = [
    { path: '/', heading: /MMR Real Estate Market/i },
    { path: '/market-overview', heading: /Market Overview — Kurla Pilot & MMR/i },
    { path: '/localities/kurla-east', heading: /Kurla East — Locality Intelligence/i },
    { path: '/localities/kurla-west', heading: /Kurla West — Locality Intelligence/i },
    { path: '/marketplace', heading: /Property Marketplace/i },
    { path: '/calculator', heading: /Investment Calculator/i },
    { path: '/compare', heading: /Property Comparison/i },
    { path: '/intelligence', heading: /Investment Intelligence Scanner/i },
    { path: '/map', heading: /Map Explorer — Mumbai Metropolitan Region/i },
    { path: '/owner', heading: /Owner Portal/i },
    { path: '/builder', heading: /Builder Portal/i },
    { path: '/investor', heading: /Investor Dashboard/i },
    { path: '/watchlist', heading: /Watchlist/i },
    { path: '/enquiries', heading: /Enquiries & Site Visits/i },
    { path: '/settings', heading: /Profile & Settings/i },
    { path: '/login', heading: /Sign In to LANDX/i },
    { path: '/register', heading: /Create LANDX Account/i },
    { path: '/reset-password', heading: /Password Recovery/i },
  ];

  it.each(routesToVerify)('renders route $path cleanly', ({ path, heading }) => {
    renderAtRoute(path);
    expect(screen.getByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('keeps the dashboard honest when Supabase is not configured', () => {
    renderAtRoute('/');
    expect(screen.getByText(/Connect Supabase to read approved market observations/i)).toBeInTheDocument();
    expect(screen.getByText(/19 urban local bodies/)).toBeInTheDocument();
    expect(screen.queryByText('118.4')).not.toBeInTheDocument();
  });

  it('hides synthetic project unit links until the demo showcase is explicitly enabled', () => {
    renderAtRoute('/market-overview');
    expect(screen.queryByText(/Demo Unit/)).not.toBeInTheDocument();
  });

  it('does not expose synthetic map pins', () => {
    renderAtRoute('/map');
    expect(screen.queryByRole('button', { name: 'Show demo listings' })).not.toBeInTheDocument();
  });

  it('does not resolve removed demo listings as published properties', () => {
    renderAtRoute('/properties/demo-kurla-01');
    expect(screen.getByText('Property record not found')).toBeInTheDocument();
  });

  it('shows Mumbai and wider MMR references by default and can switch to detailed Kurla places', async () => {
    const user = userEvent.setup();
    renderAtRoute('/map');
    expect(screen.getByText('Mumbai, Navi Mumbai & MMR Map')).toBeInTheDocument();
    expect(screen.getAllByText('Greater Mumbai').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Khalapur').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Nehru Nagar').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByPlaceholderText(/Search Mumbai, Navi Mumbai, project, PIN code/i)).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Listing intent' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Property category' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Kurla Pilot' }));
    expect(screen.getByText('Kurla East & West Pilot Map')).toBeInTheDocument();
    expect(screen.getAllByText('Nehru Nagar').length).toBeGreaterThanOrEqual(1);
  });

  it('returns localities and neighbourhoods without unverified projects when searching "Kurla"', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');
    const searchInput = screen.getByLabelText(
      'Search MMR places, Kurla localities, projects, listings, and routes'
    );
    await user.type(searchInput, 'Kurla');
    const listbox = screen.getByRole('listbox', { name: 'Search suggestions' });
    expect(within(listbox).getByText('Kurla East')).toBeInTheDocument();
    expect(within(listbox).getByText('Kurla West')).toBeInTheDocument();
    expect(within(listbox).getByText('Nehru Nagar')).toBeInTheDocument();
    expect(within(listbox).queryByText(/Equinox Business Park/)).not.toBeInTheDocument();
  });

  it('finds MMR urban areas from the global search', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');
    await user.type(
      screen.getByLabelText('Search MMR places, Kurla localities, projects, listings, and routes'),
      'Thane'
    );
    const listbox = screen.getByRole('listbox', { name: 'Search suggestions' });
    expect(within(listbox).getByText('Thane')).toBeInTheDocument();
    expect(within(listbox).getByText(/market data may be unavailable/i)).toBeInTheDocument();
  });

  it('shows Insufficient Data for Kurla East until live observations are approved', () => {
    renderAtRoute('/localities/kurla-east');
    expect(screen.getByText(/Insufficient Residential data for Kurla East/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show DEMO DATA' })).not.toBeInTheDocument();
  });

  it('keeps Market Overview comparisons empty without live approved observations', () => {
    renderAtRoute('/market-overview');
    expect(screen.getAllByText('Insufficient Data').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: 'Preview Segregated DEMO DATA' })).not.toBeInTheDocument();
  });

  it('keeps live admin review tools closed until a live Supabase admin session exists', () => {
    renderAtRoute('/admin');
    expect(screen.getByText('Live Admin Access Unavailable')).toBeInTheDocument();
    expect(screen.getByText(/Local preview data cannot be approved or published/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Validate & Stage CSV' })).not.toBeInTheDocument();
  });

  it('does not substitute demo listings when live marketplace data is unavailable', () => {
    renderAtRoute('/marketplace');
    expect(screen.getByText(/Supabase connection required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Nehru Nagar Redevelopment Vicinity/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText('Search listings')).toBeInTheDocument();
  });

  it('updates Investment Calculator yields dynamically when inputs change', async () => {
    const user = userEvent.setup();
    renderAtRoute('/calculator');
    const rentInput = screen.getByLabelText('Expected Monthly Rent');
    await user.clear(rentInput);
    await user.type(rentInput, '50000');
    expect(screen.getByText('5.00%')).toBeInTheDocument();
  });

  it('renders 404 NotFoundPage on unknown routes', () => {
    renderAtRoute('/unknown-route-123');
    expect(screen.getByText(/Route not found \(404\)/i)).toBeInTheDocument();
  });
});
