import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { HelmetProvider } from "react-helmet-async";
import Admin from "./Admin";

const mockApplicationsResponse = {
  applications: [
    {
      id: 42,
      refNumber: "NOVA-123456",
      status: "received",
      kind: "personnel",
      profile: "particuliers",
      purpose: "travaux",
      amount: 15000,
      months: 36,
      monthly: 445.5,
      tann: 3.9,
      taeg: 4.1,
      mtic: 16038,
      civility: "Mme",
      firstName: "Camille",
      lastName: "Rousseau",
      email: "camille@test.fr",
      phone: "+33612345678",
      birth: "1992-04-12",
      country: "France",
      city: "Lyon",
      employment: "cdi",
      seniority: "3 à 5 ans",
      income: 3200,
      charges: 700,
      housing: "Locataire",
      iban: "FR7630006000011234567890189",
      consent: true,
      marketing: false,
      adminNotes: "",
      createdAt: "2026-12-01T10:30:00.000Z",
      documents: [
        {
          id: 1,
          kind: "identity_recto",
          originalName: "cni-recto.jpg",
          storageKey: "key-recto-1",
          mime: "image/jpeg",
          size: 204800,
          createdAt: "2026-12-01T10:30:00.000Z",
        },
        {
          id: 2,
          kind: "income",
          originalName: "fiche-paie.pdf",
          storageKey: "key-income-2",
          mime: "application/pdf",
          size: 512000,
          createdAt: "2026-12-01T10:30:00.000Z",
        },
      ],
    },
  ],
  total: 1,
  limit: 100,
  offset: 0,
  stats: {
    totalAll: 1,
    received: 1,
    inReview: 0,
    approved: 0,
    rejected: 0,
    totalAmount: 15000,
    withDocuments: 1,
  },
};

function renderAdmin() {
  return render(
    <HelmetProvider>
      <Admin />
    </HelmetProvider>,
  );
}

describe("Admin page", () => {
  beforeEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.stubGlobal(
      "URL",
      Object.assign(URL, {
        createObjectURL: vi.fn(() => "blob:http://localhost/mock-image"),
        revokeObjectURL: vi.fn(),
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("affiche l'écran de connexion et refuse un jeton vide", async () => {
    const user = userEvent.setup();
    renderAdmin();

    expect(screen.getByText("Accès aux dossiers clients")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Accéder à l'espace admin/i }));
    expect(screen.getByText("Veuillez saisir le jeton administrateur.")).toBeInTheDocument();
  });

  it("connecte l'admin, affiche les dossiers et charge les images du client", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/api/admin/applications") && (!init?.method || init.method === "GET")) {
        return new Response(JSON.stringify(mockApplicationsResponse), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/api/admin/file")) {
        return new Response(new Blob(["fake-bytes"], { type: "image/jpeg" }), {
          status: 200,
          headers: { "Content-Type": "image/jpeg" },
        });
      }
      if (url.includes("/api/admin/applications") && init?.method === "PATCH") {
        return new Response(
          JSON.stringify({ ok: true, application: { id: 42, status: "approved", adminNotes: "" } }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify({ error: "Not found" }), { status: 404 });
    });
    vi.stubGlobal("fetch", fetchMock);

    renderAdmin();

    await user.type(screen.getByLabelText("Jeton d'accès administrateur"), "secret-token");
    await user.click(screen.getByRole("button", { name: /Accéder à l'espace admin/i }));

    await waitFor(() => {
      expect(screen.getByText("NOVA-123456")).toBeInTheDocument();
    });
    expect(screen.getByText("Mme Camille Rousseau")).toBeInTheDocument();
    expect(screen.getByText("ID Recto")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Consulter/i }));

    await waitFor(() => {
      expect(screen.getByText("Images et justificatifs renseignés (2)")).toBeInTheDocument();
    });
    expect(screen.getByText("cni-recto.jpg")).toBeInTheDocument();
    expect(screen.getByText("fiche-paie.pdf")).toBeInTheDocument();
    expect(screen.getByText("FR7630006000011234567890189")).toBeInTheDocument();

    await waitFor(() => {
      const img = screen.getByAltText("cni-recto.jpg") as HTMLImageElement;
      expect(img.src).toContain("blob:http://localhost/mock-image");
    });

    await user.click(screen.getByRole("button", { name: "Approuvée" }));
    await waitFor(() => {
      expect(screen.getByText("Statut mis à jour.")).toBeInTheDocument();
    });
  });

  it("affiche une erreur si le jeton est refusé (401)", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(JSON.stringify({ error: "Jeton administrateur invalide ou manquant." }), { status: 401 })),
    );

    renderAdmin();
    await user.type(screen.getByLabelText("Jeton d'accès administrateur"), "mauvais-token");
    await user.click(screen.getByRole("button", { name: /Accéder à l'espace admin/i }));

    await waitFor(() => {
      expect(screen.getByText("Jeton administrateur invalide ou manquant.")).toBeInTheDocument();
    });
  });
});
