import './CometLogo.css';

export default function CometLogo() {
    return (
        <div className="comet-logo-container">
            {/* The Comet */}
            <div className="comet-wrapper">
                <div className="comet-tail" />
                <div className="comet-head" />
            </div>

            {/* The Logo */}
            <div className="logo">
                <div className="logo-icon">М</div>
                <span className="logo-text">Marketing</span>
            </div>
        </div>
    );
}
