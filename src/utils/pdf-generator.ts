
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { translateIncidentStatus } from './escalation-helper';

// Define Interface for AutoTable extension
interface jsPDFWithAutoTable extends jsPDF {
    lastAutoTable: {
        finalY: number;
        height: number;
    };
}

// Helper to load image from URL to Base64 with Timeout
const loadImage = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error(`Timeout loading image: ${url}`)), 5000); // 5s timeout

        const img = new Image();
        img.crossOrigin = 'Anonymous';
        img.src = url;
        img.onload = () => {
            clearTimeout(timeout);
            const canvas = document.createElement('canvas');
            canvas.width = img.width;
            canvas.height = img.height;
            const ctx = canvas.getContext('2d');
            if (ctx) {
                ctx.drawImage(img, 0, 0);
                resolve(canvas.toDataURL('image/jpeg'));
            } else {
                reject(new Error('Canvas context failed'));
            }
        };
        img.onerror = (err) => {
            clearTimeout(timeout);
            reject(err);
        }
    });
};

interface ReportOptions {
    resolvedRoleLabel: string;
    resolvedTreatmentByName?: string;
}

export const generateIncidentReport = async (incident: any, options: ReportOptions) => {
    const doc = new jsPDF() as jsPDFWithAutoTable;
    const logoUrl = '/logoOCP.jpeg';

    // Colors
    const OCP_GREEN = [0, 89, 76] as [number, number, number]; // Brand Green
    const OCP_BLUE = [0, 89, 76] as [number, number, number]; // @deprecated: keeping variable name but mapping to Green for compatibility, or better: replace usages.
    // Actually, let's just use OCP_GREEN everywhere.
    const DISPLAY_COLOR = OCP_GREEN;

    const DARK_GREY = [50, 50, 50] as [number, number, number];

    // --- HEADER DECORATION ---
    // Colored top bar
    doc.setFillColor(...OCP_GREEN);
    doc.rect(0, 0, 210, 5, 'F');

    let finalY = 15;

    // --- LOGO & TITLE HEADER ---
    try {
        const logoData = await loadImage(logoUrl);
        doc.addImage(logoData, 'JPEG', 15, 12, 25, 25);
    } catch (e) {
        console.warn("Logo loading failed", e);
    }

    // Right side header info
    doc.setFont("helvetica", "bold");
    doc.setFontSize(24);
    doc.setTextColor(...OCP_GREEN);
    doc.text("RAPPORT D'INCIDENT", 200, 25, { align: 'right' });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Réf: ${incident.id}`, 200, 32, { align: 'right' });
    doc.text(`Date: ${new Date().toLocaleDateString('fr-FR')}`, 200, 37, { align: 'right' });

    // Status Badge imitation
    const statusDist = translateIncidentStatus(incident.status);
    doc.setFillColor(240, 240, 240);
    doc.setDrawColor(200);
    doc.roundedRect(150, 42, 50, 8, 2, 2, 'FD');
    doc.setFontSize(10);
    doc.setTextColor(50);
    doc.text(statusDist, 175, 47, { align: 'center' });

    finalY = 60;

    // --- 1. TWO-COLUMN LAYOUT: INFO & SIGNALEMENT ---
    // We use autoTable to create a "grid" look without borders for the main layout

    doc.setFontSize(14);
    doc.setTextColor(...OCP_GREEN);
    doc.text("Informations Principales", 15, finalY);
    finalY += 5;

    const col1X = 15;
    const col2X = 110;

    // Column 1 Table (General)
    autoTable(doc, {
        startY: finalY,
        margin: { left: col1X },
        tableWidth: 85,
        theme: 'plain',
        head: [],
        body: [
            [{ content: 'Titre', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.title],
            [{ content: 'Type', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.type],
            [{ content: 'Gravité', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.severity],
            [{ content: 'Lieu', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.location],
            [{ content: 'Date', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, new Date(incident.date).toLocaleDateString('fr-FR')],
            [{ content: 'Heure', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.time || '-'],
        ],
        styles: { fontSize: 10, cellPadding: 1, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 25 } }
    });

    const table1Height = doc.lastAutoTable.finalY;

    // Column 2 Table (Reporter)
    autoTable(doc, {
        startY: finalY,
        margin: { left: col2X },
        tableWidth: 85,
        theme: 'plain',
        head: [],
        body: [
            [{ content: 'Signalé par', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.reporter_name || 'Inconnu'],
            [{ content: 'Département', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, incident.department || '-'],
            [{ content: 'Rôle', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, options.resolvedRoleLabel],
            [{ content: 'Créé le', styles: { fontStyle: 'bold', textColor: OCP_GREEN } }, new Date(incident.created_at).toLocaleDateString('fr-FR')],
        ],
        styles: { fontSize: 10, cellPadding: 1, overflow: 'linebreak' },
        columnStyles: { 0: { cellWidth: 25 } }
    });

    const table2Height = doc.lastAutoTable.finalY;
    finalY = Math.max(table1Height, table2Height) + 10;

    // Horizontal Line
    doc.setDrawColor(220);
    doc.setLineWidth(0.5);
    doc.line(15, finalY, 195, finalY);
    finalY += 10;

    // --- 3. DESCRIPTION & DETAILS (Full Width) ---

    doc.setFontSize(14);
    doc.setTextColor(...OCP_GREEN);
    doc.text("Description & Détails complets", 15, finalY);
    finalY += 5;

    // Construct Body for Details Table
    const detailsBody = [
        ['Description', incident.description || 'Aucune description.'],
    ];

    if (incident.people_involved) detailsBody.push(['Personnes Impliquées', incident.people_involved]);
    if (incident.witness_names) detailsBody.push(['Témoins', incident.witness_names]);
    if (incident.immediate_actions) detailsBody.push(['Actions Immédiates', incident.immediate_actions]);
    if (incident.injury_details) detailsBody.push(['Blessures', incident.injury_details]);
    if (incident.environmental_impact) detailsBody.push(['Impact Env.', incident.environmental_impact]);

    autoTable(doc, {
        startY: finalY,
        head: [['Rubrique', 'Contenu']],
        body: detailsBody,
        theme: 'grid',
        headStyles: { fillColor: secondaryColor(doc), fontSize: 10, fontStyle: 'bold' },
        columnStyles: {
            0: { cellWidth: 40, fontStyle: 'bold', fillColor: [250, 250, 250] },
            1: { cellWidth: 'auto' }
        },
        styles: { fontSize: 10, cellPadding: 4, overflow: 'linebreak' }
    });

    finalY = doc.lastAutoTable.finalY + 15;

    // --- 4. TRAITEMENT (Technical Validation / investigation) ---
    if (incident.treatment_root_cause) {
        if (finalY > 220) { doc.addPage(); finalY = 20; }

        doc.setFontSize(14);
        doc.setTextColor(...OCP_GREEN);
        doc.text("Traitement de l'incident (Niveau 2)", 15, finalY);
        finalY += 5;

        autoTable(doc, {
            startY: finalY,
            head: [['Analyse', 'Résultat']],
            body: [
                ['Cause Racine', incident.treatment_root_cause],
                ['Actions Correctives', incident.treatment_corrective_actions],
                ['Actions Préventives', incident.treatment_preventive_actions],
                ['Traité par', options.resolvedTreatmentByName || incident.treatment_completed_by || 'Non spécifié'],
            ],
            theme: 'grid',
            headStyles: { fillColor: [217, 119, 6], fontSize: 10 }, // Amber-600 like
            columnStyles: {
                0: { cellWidth: 40, fontStyle: 'bold' }
            },
            styles: { fontSize: 10, cellPadding: 3 }
        });
        finalY = doc.lastAutoTable.finalY + 15;
    }

    // --- 5. PHOTOS (Optimized Space) ---
    if (incident.photos && incident.photos.length > 0) {
        // Check remaining space. We need at least 80 units for a decent photo + header
        const spaceRemaining = 280 - finalY;

        if (spaceRemaining < 80) {
            doc.addPage();
            finalY = 20;
        }

        doc.setFontSize(14);
        doc.setTextColor(...OCP_GREEN);
        doc.text("Pièces Jointes", 15, finalY);
        finalY += 10;

        for (const photoUrl of incident.photos) {
            try {
                // Check space again for EACH photo
                if (280 - finalY < 80) {
                    doc.addPage();
                    finalY = 20;
                }

                const imgData = await loadImage(photoUrl);
                const imgProps = doc.getImageProperties(imgData);

                // Max width 160 (keep margins), max height 100 per photo to fit multiple
                const pdfWidth = 160;
                let pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;

                // Limit height to conserve space (if portrait)
                if (pdfHeight > 120) {
                    pdfHeight = 120;
                }

                doc.addImage(imgData, 'JPEG', 25, finalY, pdfWidth, pdfHeight);
                finalY += pdfHeight + 10;

            } catch (err) {
                console.error("Image load error", err);
                // Skip failed image
            }
        }
    }

    // --- FOOTER ---
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        // Bottom Bar
        doc.setFillColor(...OCP_GREEN);
        doc.rect(0, 292, 210, 5, 'F');

        doc.setFontSize(8);
        doc.setTextColor(120);
        doc.text(`HSE Reporting App - Confidentiel - Page ${i} / ${pageCount}`, 105, 290, { align: 'center' });
    }

    doc.save(`Rapport_${incident.id}.pdf`);
};

// Helper for secondary color dynamic (removed function for simplicity in object)
const secondaryColor = (doc: jsPDF) => [55, 65, 81] as [number, number, number]; // Gray-700
