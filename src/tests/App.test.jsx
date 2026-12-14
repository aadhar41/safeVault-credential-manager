import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, beforeEach } from 'vitest';
import App from '../App';

describe('SafeVault Baseline App', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('renders the SafeVault header', () => {
    render(<App />);
    expect(screen.getByText(/SafeVault/i)).toBeInTheDocument();
  });

  it('loads credentials from localStorage and filters them by search query', () => {
    const sampleRecords = [
      {
        id: 'test-1',
        title: 'GitHub Account',
        username: 'devuser',
        email: 'dev@example.com',
        password: 'SampleTestPassword123!',
        notes: 'CI test fixture',
        attachments: [],
      },
      {
        id: 'test-2',
        title: 'Cloud Console',
        username: 'opsadmin',
        email: 'ops@example.com',
        password: 'AnotherTestPassword456!',
        notes: '',
        attachments: [],
      },
    ];

    localStorage.setItem('safevault_credentials', JSON.stringify(sampleRecords));
    render(<App />);

    expect(screen.getByText('GitHub Account')).toBeInTheDocument();
    expect(screen.getByText('Cloud Console')).toBeInTheDocument();

    const searchInput = screen.getByPlaceholderText(/search/i);
    fireEvent.change(searchInput, { target: { value: 'GitHub' } });

    expect(screen.getByText('GitHub Account')).toBeInTheDocument();
    expect(screen.queryByText('Cloud Console')).not.toBeInTheDocument();
  });
});
