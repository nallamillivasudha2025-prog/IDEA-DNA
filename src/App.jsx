
import { useState, useEffect } from "react";
import { jsPDF } from "jspdf";
import "./App.css";

const API_URL = "https://idea-dna.onrender.com";

function getInventionName(text, fallback) {
  const match = text.match(
    /#{1,6}\s*(?:\d+[.)]?\s*)?New Invention Name[\s\S]*?\*\*([^*]+)\*\*/i
  );

  return match ? match[1].trim() : fallback;
}

function formatResult(text) {
  return (text || "").split("\n").map((line, index) => {
    const trimmedLine = line.trim();

    if (!trimmedLine) return null;

    if (trimmedLine.startsWith("#")) {
      return (
        <h3 key={index}>
          {trimmedLine.replace(/^#+\s*/, "").replace(/\*\*/g, "")}
        </h3>
      );
    }

    if (trimmedLine === "---") {
      return <hr key={index} />;
    }

    if (
      trimmedLine.startsWith("- ") ||
      trimmedLine.startsWith("* ")
    ) {
      return (
        <p className="result-bullet" key={index}>
          • {trimmedLine.slice(2).replace(/\*\*/g, "")}
        </p>
      );
    }

    return (
      <p key={index}>
        {trimmedLine.replace(/\*\*/g, "")}
      </p>
    );
  });
}

function cleanPDFText(text) {
  return (text || "")
    .replace(/\r/g, "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<\/?[^>]+>/g, "")
    .replace(/\*\*/g, "")
    .replace(/\*/g, "")
    .replace(/#{1,6}\s*/g, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/^\s*\|[-|:\s]+\|?\s*$/gm, "")
    .replace(/\|/g, "  |  ")
    .replace(/→/g, "->")
    .replace(/←/g, "<-")
    .replace(/×/g, "x")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/é/g, "e")
    .replace(/è/g, "e")
    .replace(/á/g, "a")
    .replace(/í/g, "i")
    .replace(/ó/g, "o")
    .replace(/ú/g, "u")
    .replace(/ñ/g, "n")
    .replace(/ü/g, "u")
    .replace(/[^\x20-\x7E\n]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
}

function getProjectKey(idea1, idea2) {
  return `${(idea1 || "").trim().toLowerCase()}|||${(
    idea2 || ""
  ).trim().toLowerCase()}`;
}

function App() {
  const [idea1, setIdea1] = useState("Spotify");
  const [idea2, setIdea2] = useState("Google Maps");

  const [dna1, setDna1] = useState("");
  const [dna2, setDna2] = useState("");

  const [result, setResult] = useState("");
  const [generation, setGeneration] = useState(1);

  const [ideas, setIdeas] = useState([]);
  const [currentId, setCurrentId] = useState(null);

  const [evaluation, setEvaluation] = useState("");
  const [loading, setLoading] = useState(false);
  const [evaluating, setEvaluating] = useState(false);

  // LOAD SAVED INVENTIONS

  useEffect(() => {
    async function loadInventions() {
      try {
        const response = await fetch(`${API_URL}/inventions`);

        if (!response.ok) {
          throw new Error("Could not load inventions");
        }

        const data = await response.json();

        const savedIdeas = data.inventions.map((item) => ({
          id: item.id,
          idea1: item.idea1,
          idea2: item.idea2,
          dna1: item.dna1 || "",
          dna2: item.dna2 || "",
          name: getInventionName(
            item.invention,
            "Generation " + item.generation
          ),
          generation: item.generation,
          description: item.invention,
          evaluation: item.evaluation || "",
          createdAt: item.created_at
        }));

        setIdeas(savedIdeas);

      } catch (error) {
        console.error("Could not load inventions:", error);
      }
    }

    loadInventions();
  }, []);

  // GROUP PROJECTS

  const projects = ideas.reduce((groups, idea) => {
    const key = getProjectKey(idea.idea1, idea.idea2);

    if (!groups[key]) {
      groups[key] = {
        key,
        idea1: idea.idea1,
        idea2: idea.idea2,
        generations: []
      };
    }

    groups[key].generations.push(idea);

    return groups;
  }, {});

  const projectList = Object.values(projects);

  // SAVE INVENTION

  async function saveInvention(
    firstIdea,
    secondIdea,
    firstDNA,
    secondDNA,
    invention,
    currentGeneration
  ) {
    const response = await fetch(`${API_URL}/inventions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        idea1: firstIdea,
        idea2: secondIdea,
        dna1: firstDNA,
        dna2: secondDNA,
        invention,
        generation: currentGeneration
      })
    });

    if (!response.ok) {
      throw new Error("Could not save invention");
    }

    return await response.json();
  }

  // EXTRACT DNA

  async function extractDNA(idea) {
    const response = await fetch(`${API_URL}/extract-dna`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ idea })
    });

    if (!response.ok) {
      throw new Error("DNA extraction failed");
    }

    const data = await response.json();

    return data.dna;
  }

  // FUSE IDEAS

  async function fuseIdeas() {
    const firstIdea = idea1.trim();
    const secondIdea = idea2.trim();

    if (!firstIdea || !secondIdea) {
      alert("Please enter both ideas.");
      return;
    }

    setLoading(true);
    setResult("");
    setDna1("");
    setDna2("");
    setEvaluation("");
    setCurrentId(null);
    setGeneration(1);

    try {
      const [firstDNA, secondDNA] = await Promise.all([
        extractDNA(firstIdea),
        extractDNA(secondIdea)
      ]);

      setDna1(firstDNA);
      setDna2(secondDNA);

      const response = await fetch(`${API_URL}/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          idea1: firstIdea,
          idea2: secondIdea
        })
      });

      if (!response.ok) {
        throw new Error("Idea fusion failed");
      }

      const data = await response.json();
      const invention = data.analysis;

      const newIdea = {
        idea1: firstIdea,
        idea2: secondIdea,
        dna1: firstDNA,
        dna2: secondDNA,
        name: getInventionName(
          invention,
          firstIdea + " x " + secondIdea
        ),
        generation: 1,
        description: invention,
        evaluation: ""
      };

      setResult(invention);

      try {
        const saved = await saveInvention(
          firstIdea,
          secondIdea,
          firstDNA,
          secondDNA,
          invention,
          1
        );

        newIdea.id = saved.id;
        setCurrentId(saved.id);

      } catch (saveError) {
        console.error(saveError);
        alert("Invention created, but database saving failed.");
      }

      setIdeas((previous) => [
        newIdea,
        ...previous
      ]);

    } catch (error) {
      alert(
        "Something went wrong. Check whether the backend and LM Studio are running."
      );
      console.error(error);

    } finally {
      setLoading(false);
    }
  }

  // EVOLVE INVENTION

  async function mutateIdea() {
    if (!result) return;

    setLoading(true);
    setEvaluation("");

    try {
      const response = await fetch(`${API_URL}/evolve`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          idea: result,
          generation
        })
      });

      if (!response.ok) {
        throw new Error("Evolution failed");
      }

      const data = await response.json();

      const newIdea = {
        idea1,
        idea2,
        dna1,
        dna2,
        name: getInventionName(
          data.evolution,
          "Generation " + data.generation
        ),
        generation: data.generation,
        description: data.evolution,
        evaluation: ""
      };

      setResult(data.evolution);
      setGeneration(data.generation);
      setCurrentId(null);

      try {
        const saved = await saveInvention(
          idea1,
          idea2,
          dna1,
          dna2,
          data.evolution,
          data.generation
        );

        newIdea.id = saved.id;
        setCurrentId(saved.id);

      } catch (saveError) {
        console.error(saveError);
        alert("Generation created, but database saving failed.");
      }

      setIdeas((previous) => [
        newIdea,
        ...previous
      ]);

    } catch (error) {
      alert("Could not evolve the idea. Please try again.");
      console.error(error);

    } finally {
      setLoading(false);
    }
  }

  // EVALUATE INVENTION

  async function evaluateInvention() {
    if (!result) return;

    setEvaluating(true);
    setEvaluation("");

    try {
      const response = await fetch(`${API_URL}/evaluate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          idea1,
          idea2,
          invention: result,
          generation,
          invention_id: currentId
        })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(
          errorData.detail || "Evaluation failed"
        );
      }

      const data = await response.json();

      setEvaluation(data.evaluation);

      setIdeas((previous) =>
        previous.map((item) =>
          item.id === currentId
            ? {
                ...item,
                evaluation: data.evaluation
              }
            : item
        )
      );

    } catch (error) {
      alert("Could not evaluate invention: " + error.message);
      console.error(error);

    } finally {
      setEvaluating(false);
    }
  }

  // SELECT GENERATION

  function selectGeneration(idea) {
    setIdea1(idea.idea1);
    setIdea2(idea.idea2);

    setDna1(idea.dna1 || "");
    setDna2(idea.dna2 || "");

    setResult(idea.description);
    setGeneration(idea.generation);
    setCurrentId(idea.id || null);
    setEvaluation(idea.evaluation || "");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }

  // DELETE GENERATION

  async function deleteInvention(idea) {
    if (!idea.id) {
      alert("This invention is not saved in the database.");
      return;
    }

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this generation?"
    );

    if (!confirmDelete) return;

    try {
      const response = await fetch(
        `${API_URL}/inventions/${idea.id}`,
        { method: "DELETE" }
      );

      if (!response.ok) {
        throw new Error("Could not delete invention");
      }

      setIdeas((previous) =>
        previous.filter((item) => item.id !== idea.id)
      );

      if (currentId === idea.id) {
        setResult("");
        setGeneration(1);
        setCurrentId(null);
        setEvaluation("");
        setDna1("");
        setDna2("");
      }

    } catch (error) {
      alert("Could not delete the invention.");
      console.error(error);
    }
  }

  // PDF EXPORT

  function exportInventionPDF() {
    if (!result) {
      alert("Please generate an invention first.");
      return;
    }

    const doc = new jsPDF();

    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();

    const purple = [126, 76, 190];
    const dark = [40, 30, 60];
    const grey = [100, 95, 110];

    let y = 25;

    function addPage() {
      doc.addPage();
      y = 25;
    }

    function checkSpace(required = 12) {
      if (y + required > pageHeight - 25) {
        addPage();
      }
    }

    function addHeading(title) {
      checkSpace(20);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.setTextColor(...purple);

      const lines = doc.splitTextToSize(
        cleanPDFText(title),
        pageWidth - 30
      );

      lines.forEach((line) => {
        checkSpace(10);
        doc.text(line, 15, y);
        y += 8;
      });

      doc.setDrawColor(...purple);
      doc.line(15, y, pageWidth - 15, y);

      y += 8;
    }

    function addParagraph(content) {
      const cleaned = cleanPDFText(content);

      if (!cleaned) return;

      const lines = doc.splitTextToSize(
        cleaned,
        pageWidth - 30
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(...dark);

      lines.forEach((line) => {
        checkSpace(7);
        doc.text(line, 15, y);
        y += 5.5;
      });

      y += 3;
    }

    function addContent(title, content) {
      addHeading(title);

      (content || "Not available").split("\n").forEach((line) => {
        const cleanLine = line.trim();

        if (!cleanLine || cleanLine === "---") {
          y += 2;
          return;
        }

        if (cleanLine.startsWith("#")) {
          addHeading(cleanLine.replace(/^#+\s*/, ""));
        } else {
          addParagraph(cleanLine);
        }
      });

      y += 5;
    }

    // COVER

    doc.setFillColor(25, 17, 43);
    doc.rect(0, 0, pageWidth, pageHeight, "F");

    doc.setFillColor(...purple);
    doc.circle(pageWidth / 2, 75, 24, "F");

    doc.setFont("helvetica", "bold");
    doc.setFontSize(30);
    doc.setTextColor(255, 255, 255);

    doc.text("IDEA DNA", pageWidth / 2, 125, {
      align: "center"
    });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(15);

    doc.text(
      "CREATIVE INVENTION REPORT",
      pageWidth / 2,
      140,
      { align: "center" }
    );

    doc.setDrawColor(190, 150, 255);
    doc.line(45, 155, pageWidth - 45, 155);

    doc.setFontSize(12);

    doc.text(
      doc.splitTextToSize(
        "First Idea: " + cleanPDFText(idea1),
        pageWidth - 40
      ),
      pageWidth / 2,
      175,
      { align: "center" }
    );

    doc.text(
      doc.splitTextToSize(
        "Second Idea: " + cleanPDFText(idea2),
        pageWidth - 40
      ),
      pageWidth / 2,
      190,
      { align: "center" }
    );

    doc.setFontSize(13);

    doc.text(
      "Generation " + generation,
      pageWidth / 2,
      215,
      { align: "center" }
    );

    doc.setFontSize(10);
    doc.setTextColor(205, 195, 220);

    doc.text(
      "Imagine. Combine. Evolve.",
      pageWidth / 2,
      270,
      { align: "center" }
    );

    // REPORT

    addPage();

    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(...purple);

    doc.text("INVENTION REPORT", 15, y);
    y += 18;

    addContent("FIRST IDEA: " + idea1, dna1);
    addContent("SECOND IDEA: " + idea2, dna2);
    addContent("GENERATION " + generation + " INVENTION", result);

    if (evaluation) {
      addContent("AI INVENTION EVALUATION", evaluation);
    }

    addHeading("EVOLUTION HISTORY");

    const currentHistory = ideas
      .filter(
        (item) =>
          getProjectKey(item.idea1, item.idea2) ===
          getProjectKey(idea1, idea2)
      )
      .slice()
      .sort((a, b) => a.generation - b.generation);

    currentHistory.forEach((item) => {
      addParagraph(
        "Generation " + item.generation + ": " + item.name
      );
    });

    // PAGE NUMBERS

    const totalPages = doc.internal.getNumberOfPages();

    for (let page = 2; page <= totalPages; page++) {
      doc.setPage(page);

      doc.setDrawColor(...purple);

      doc.line(
        15,
        pageHeight - 17,
        pageWidth - 15,
        pageHeight - 17
      );

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...grey);

      doc.text(
        "IDEA DNA | Creative Invention Report",
        15,
        pageHeight - 10
      );

      doc.text(
        "Page " + (page - 1) + " of " + (totalPages - 1),
        pageWidth - 15,
        pageHeight - 10,
        { align: "right" }
      );
    }

    const inventionName = getInventionName(
      result,
      "IDEA-DNA-Invention"
    );

    const safeName = cleanPDFText(inventionName)
      .replace(/[^a-z0-9]/gi, "-");

    doc.save(
      safeName + "-Generation-" + generation + ".pdf"
    );
  }

  return (
    <div className="app">

      <nav className="navbar">
        <h2 className="logo">IDEA DNA</h2>
        <span>Creative Invention Engine</span>
      </nav>

      <section className="hero">
        <p className="hero-label">THE CREATIVE INVENTION ENGINE</p>

        <h1>
          Discover the DNA of
          <br />
          <span>Innovation</span>
        </h1>

        <p>
          Combine two different ideas and create something
          completely new. Evaluate and evolve your invention with AI.
        </p>
      </section>

      <section className="lab">
        <h2>Idea Fusion Lab</h2>

        <div className="input-grid">
          <div className="input-card">
            <label>First Idea</label>

            <input
              type="text"
              value={idea1}
              onChange={(e) => setIdea1(e.target.value)}
              disabled={loading}
            />
          </div>

          <div className="input-card">
            <label>Second Idea</label>

            <input
              type="text"
              value={idea2}
              onChange={(e) => setIdea2(e.target.value)}
              disabled={loading}
            />
          </div>
        </div>

        <button
          className="fuse-button"
          onClick={fuseIdeas}
          disabled={loading || evaluating}
        >
          {loading ? "Creating..." : "Extract DNA & Fuse Ideas"}
        </button>
      </section>

      {(dna1 || dna2) && (
        <section className="dna-section">
          <h2>Extracted Conceptual DNA</h2>

          <div className="dna-profiles">
            <div className="dna-profile">
              <h3>{idea1}</h3>
              <p>{dna1}</p>
            </div>

            <div className="dna-profile">
              <h3>{idea2}</h3>
              <p>{dna2}</p>
            </div>
          </div>
        </section>
      )}

      {(loading || evaluating) && (
        <div className="loading-panel">
          <div className="loading-spinner"></div>
          <p>
            {evaluating
              ? "AI is evaluating your invention..."
              : "AI is thinking and creating your invention..."}
          </p>
        </div>
      )}

      {result && (
        <section className="result">
          <p className="section-eyebrow">YOUR CREATION</p>

          <h2>AI Generated Invention</h2>

          <span className="generation-badge">
            Generation {generation}
          </span>

          <div className="result-description">
            {formatResult(result)}
          </div>

          <div className="result-buttons">
            <button
              className="mutate-button"
              onClick={mutateIdea}
              disabled={loading || evaluating}
            >
              {loading ? "Evolving..." : "Evolve This Idea"}
            </button>

            <button
              className="evaluate-button"
              onClick={evaluateInvention}
              disabled={loading || evaluating}
            >
              {evaluating ? "Evaluating..." : "Evaluate Invention"}
            </button>

            <button
              className="fuse-button"
              onClick={exportInventionPDF}
              disabled={loading || evaluating}
            >
              Download Invention PDF
            </button>
          </div>
        </section>
      )}

      {evaluation && (
        <section className="evaluation-section">
          <p className="section-eyebrow">AI ANALYSIS</p>

          <h2>Invention Evaluation</h2>

          <p className="evaluation-note">
            AI-generated estimates, not verified market research
            or technical testing.
          </p>

          <div className="evaluation-description">
            {formatResult(evaluation)}
          </div>
        </section>
      )}

      {projectList.length > 0 && (
        <section className="history">
          <p className="section-eyebrow">YOUR CREATIVE WORKSPACE</p>

          <h2>My Invention Projects</h2>

          <p className="project-subtitle">
            Your ideas, inventions and generations in one place.
          </p>

          <div className="project-list">
            {projectList.map((project) => (
              <div className="project-card" key={project.key}>

                <div className="project-header">
                  <div>
                    <h3>
                      {project.idea1} × {project.idea2}
                    </h3>

                    <p>
                      {project.generations.length} saved generation
                      {project.generations.length !== 1 ? "s" : ""}
                    </p>
                  </div>

                  <span className="project-icon">✦</span>
                </div>

                <div className="project-generations">
                  {project.generations
                    .slice()
                    .sort((a, b) => b.generation - a.generation)
                    .map((idea) => (
                      <div
                        className={`project-generation ${
                          idea.id === currentId ? "selected-generation" : ""
                        }`}
                        key={idea.id || idea.description}
                      >
                        <div
                          className="generation-details"
                          onClick={() => selectGeneration(idea)}
                        >
                          <h4>{idea.name}</h4>

                          <p>
                            Generation {idea.generation}
                          </p>

                          <span>
                            {idea.evaluation
                              ? "AI evaluated"
                              : "Not evaluated"}
                          </span>

                          <span className="view-invention">
                            View this invention →
                          </span>
                        </div>

                        {idea.id && (
                          <button
                            type="button"
                            className="delete-history-button"
                            onClick={() => deleteInvention(idea)}
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    ))}
                </div>

              </div>
            ))}
          </div>
        </section>
      )}

      <footer>
        <p>IDEA DNA | Imagine. Combine. Evolve.</p>
      </footer>

    </div>
  );
}

export default App;
