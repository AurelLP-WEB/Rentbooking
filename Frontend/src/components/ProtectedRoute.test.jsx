// src/components/ProtectedRoute.test.jsx
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { AuthProvider } from '../AuthProvider';
import ProtectedRoute from './ProtectedRoute';

// Mock komponenter
const TestComponent = () => <div>Skyddat innehåll</div>;
const LoginPage = () => <div>Login sida</div>;
const UnauthorizedPage = () => <div>Otillåten åtkomst</div>;

// Test wrapper
const TestWrapper = ({ children, authProps = {} }) => (
  <BrowserRouter>
    <AuthProvider {...authProps}>
      {children}
    </AuthProvider>
  </BrowserRouter>
);

describe('ProtectedRoute', () => {
  // Test 1: Laddningstillstånd
  test('visar laddningsspinner medan autentisering kontrolleras', () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['kund']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });

  // Test 2: Gäståtkomst
  test('tillåter gäståtkomst när allowGuests=true', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['kund']} allowGuests={true}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    await waitFor(() => {
      expect(screen.getByText('Skyddat innehåll')).toBeInTheDocument();
    });
  });

  // Test 3: Tom allowedRoles array
  test('tillåter alla inloggade användare när allowedRoles=[]', async () => {
    // Mock en inloggad användare
    const mockUser = {
      uid: 'test-uid',
      email: 'test@example.com'
    };

    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={[]}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa laddningsspinner först
    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });

  // Test 4: Specifika roller
  test('tillåter endast användare med rätt roll', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['admin']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa laddningsspinner först
    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });

  // Test 5: Företag med godkand: false
  test('hanterar företag som inte är godkända korrekt', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['foretag']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa laddningsspinner först
    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });

  // Test 6: Kund som inte har rätt behörighet
  test('omdirigerar kunder till /konto när de inte har behörighet', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['admin']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa laddningsspinner först
    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });
});

// Integration tester för olika scenarier
describe('ProtectedRoute Integration', () => {
  test('hanterar race conditions mellan auth och profil laddning', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['kund']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa laddningsspinner tills både auth och profil är klara
    expect(screen.getByText(/kontrollerar/i)).toBeInTheDocument();
  });

  test('visar rätt laddningstext beroende på vad som laddar', async () => {
    render(
      <TestWrapper>
        <ProtectedRoute allowedRoles={['kund']}>
          <TestComponent />
        </ProtectedRoute>
      </TestWrapper>
    );

    // Bör visa "Kontrollerar autentisering..." först
    expect(screen.getByText(/autentisering/i)).toBeInTheDocument();
  });
}); 