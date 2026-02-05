import { useState, useEffect } from 'react';
import { Moon, Sun, Cloud, Star } from 'lucide-react';

export default function ThemeToggle() {
    // Default to dark mode (false = dark, true = light)
    const [isLight, setIsLight] = useState(false);

    useEffect(() => {
        if (isLight) {
            document.body.classList.add('theme-light');
        } else {
            document.body.classList.remove('theme-light');
        }
    }, [isLight]);

    return (
        <button
            onClick={() => setIsLight(!isLight)}
            className="theme-toggle"
            title={isLight ? "Switch to Cosmic Theme" : "Switch to Light Theme"}
        >
            <div className={`toggle-icon ${isLight ? 'sun-active' : 'moon-active'}`}>
                {isLight ? (
                    // Sun with Cloud
                    <div className="icon-group sun-group">
                        <Sun className="icon-sun" size={20} />
                        <Cloud className="icon-cloud" size={14} />
                    </div>
                ) : (
                    // Moon with Stars
                    <div className="icon-group moon-group">
                        <Moon className="icon-moon" size={20} />
                        <Star className="icon-star star-1" size={8} />
                        <Star className="icon-star star-2" size={6} />
                    </div>
                )}
            </div>
        </button>
    );
}
