
import { useEffect, useRef, useState } from "react";

export default function VoiceAssistant({
    onNavigate,
    onRefresh,
    onInvestigate,
    investigation,
    selectedIncidentName,
}) {
    const [listening, setListening] = useState(false);
    const [message, setMessage] = useState(
        "Hello! I'm Beacon. How can I help?"
    );
    const [supported, setSupported] = useState(true);
    const [isOpen, setIsOpen] = useState(true);

    const recognitionRef = useRef(null);

    function speak(text) {
        if (!("speechSynthesis" in window)) return;

        window.speechSynthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "en-IN";
        utterance.rate = 1;
        utterance.pitch = 1;

        window.speechSynthesis.speak(utterance);
    }

    function respond(text) {
        setMessage(text);
        speak(text);
    }

    function closeAssistant() {
        recognitionRef.current?.stop();
        window.speechSynthesis?.cancel();
        setListening(false);
        setIsOpen(false);
    }

    useEffect(() => {
        const SpeechRecognition =
            window.SpeechRecognition ||
            window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            setSupported(false);
            setMessage(
                "Voice recognition is not supported. Please use Google Chrome."
            );
            return;
        }

        const recognition = new SpeechRecognition();

        recognition.lang = "en-IN";
        recognition.continuous = false;
        recognition.interimResults = false;

        recognition.onstart = () => {
            setListening(true);
            setMessage("Listening... Speak your command.");
        };

        recognition.onend = () => {
            setListening(false);
        };

        recognition.onerror = (event) => {
            setListening(false);

            const errorMessages = {
                "not-allowed": "Microphone permission was denied.",
                "no-speech": "I could not hear anything. Please try again.",
                "audio-capture": "No microphone was detected.",
                network: "Speech recognition network error.",
            };

            setMessage(
                errorMessages[event.error] ||
                "Voice recognition encountered an error."
            );
        };

        recognition.onresult = (event) => {
            const command = event.results[
                event.results.length - 1
            ][0].transcript.toLowerCase().trim();

            handleCommand(command);
        };

        recognitionRef.current = recognition;

        return () => {
            try {
                recognition.stop();
            } catch {
                // Recognition may already be stopped.
            }

            window.speechSynthesis?.cancel();
        };
    }, []);

    function handleCommand(command) {
        if (
            command.includes("overview") ||
            command.includes("dashboard") ||
            command.includes("home")
        ) {
            onNavigate?.("Overview");
            respond("Opening system overview.");
            return;
        }

        if (command.includes("incident")) {
            onNavigate?.("Incidents");
            respond("Opening all incidents.");
            return;
        }

        if (
            command.includes("investigation") ||
            command.includes("investigate")
        ) {
            onNavigate?.("AI Investigation");
            respond(
                `Starting investigation for ${selectedIncidentName || "the selected incident"
                }.`
            );
            onInvestigate?.();
            return;
        }

        if (
            command.includes("recovery") ||
            command.includes("recoveries")
        ) {
            onNavigate?.("Recovery");
            respond("Opening recovery management.");
            return;
        }

        if (
            command.includes("audit") ||
            command.includes("history")
        ) {
            onNavigate?.("Audit History");
            respond("Opening audit history.");
            return;
        }

        if (
            command.includes("refresh") ||
            command.includes("reload")
        ) {
            onRefresh?.();
            respond("Refreshing Beacon dashboard data.");
            return;
        }

        if (
            command.includes("read report") ||
            command.includes("read investigation") ||
            command.includes("speak report")
        ) {
            if (!investigation) {
                respond("Please run an investigation first.");
                return;
            }

            const summary = [
                `Investigation report for ${selectedIncidentName || "selected incident"
                }.`,
                `Root cause: ${investigation.root_cause || "Not available"}.`,
                `Explanation: ${investigation.root_cause_explanation || "Not available"
                }.`,
                `Recommended action: ${investigation.recommended_action || "Not available"
                }.`,
            ].join(" ");

            respond(summary);
            return;
        }

        respond(
            "Sorry, I did not understand. Try open incidents, investigate, open recovery, or refresh dashboard."
        );
    }

    function startListening() {
        if (!recognitionRef.current || listening) return;

        try {
            window.speechSynthesis?.cancel();
            recognitionRef.current.start();
        } catch {
            setMessage("Please wait a moment and try again.");
        }
    }

    function stopListening() {
        recognitionRef.current?.stop();
        setListening(false);
        setMessage("Voice assistant stopped.");
    }

    if (!isOpen) {
        return (
            <button
                onClick={() => setIsOpen(true)}
                title="Open Beacon Voice Assistant"
                aria-label="Open Beacon Voice Assistant"
                style={{
                    position: "fixed",
                    right: "25px",
                    bottom: "25px",
                    zIndex: 9999,
                    width: "60px",
                    height: "60px",
                    borderRadius: "50%",
                    border: "none",
                    background: "#2563eb",
                    color: "white",
                    fontSize: "26px",
                    cursor: "pointer",
                    boxShadow: "0 5px 20px rgba(0,0,0,0.3)",
                }}
            >
                🎙️
            </button>
        );
    }

    return (
        <div
            style={{
                position: "fixed",
                right: "24px",
                bottom: "24px",
                zIndex: 9999,
                width: "360px",
                maxWidth: "calc(100vw - 32px)",
                padding: "20px",
                borderRadius: "18px",
                background: "#111827",
                color: "#ffffff",
                boxShadow: "0 10px 35px rgba(0,0,0,0.3)",
            }}
        >
            <div
                style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: "14px",
                }}
            >
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                    }}
                >
                    <div
                        style={{
                            width: "42px",
                            height: "42px",
                            borderRadius: "50%",
                            background: "#2563eb",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "21px",
                        }}
                    >
                        🎙️
                    </div>

                    <div>
                        <strong style={{ fontSize: "15px" }}>
                            Beacon Voice Assistant
                        </strong>

                        <div
                            style={{
                                fontSize: "11px",
                                color: listening ? "#4ade80" : "#94a3b8",
                                marginTop: "4px",
                            }}
                        >
                            {listening ? "● LISTENING" : "● VOICE READY"}
                        </div>
                    </div>
                </div>

                {/* Close button */}
                <button
                    onClick={closeAssistant}
                    title="Close Voice Assistant"
                    aria-label="Close Voice Assistant"
                    style={{
                        width: "30px",
                        height: "30px",
                        border: "none",
                        borderRadius: "8px",
                        background: "#263449",
                        color: "#ffffff",
                        fontSize: "21px",
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                    }}
                >
                    ×
                </button>
            </div>

            <p
                style={{
                    fontSize: "13px",
                    lineHeight: "1.6",
                    color: "#cbd5e1",
                    minHeight: "42px",
                }}
            >
                {message}
            </p>

            {!supported && (
                <p style={{ color: "#fca5a5", fontSize: "12px" }}>
                    Please use Google Chrome for voice recognition.
                </p>
            )}

            <button
                onClick={listening ? stopListening : startListening}
                disabled={!supported}
                style={{
                    width: "100%",
                    padding: "13px",
                    marginTop: "10px",
                    border: "none",
                    borderRadius: "9px",
                    background: listening ? "#dc2626" : "#2563eb",
                    color: "white",
                    fontWeight: "600",
                    cursor: supported ? "pointer" : "not-allowed",
                }}
            >
                {listening ? "■ Stop Listening" : "🎤 Start Speaking"}
            </button>

            <p
                style={{
                    fontSize: "11px",
                    color: "#94a3b8",
                    marginTop: "14px",
                    lineHeight: "1.6",
                }}
            >
                Try: "Open incidents", "Investigate",
                "Open recovery", "Refresh dashboard",
                or "Read investigation report".
            </p>
        </div>
    );
}
