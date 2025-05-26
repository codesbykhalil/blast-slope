import { iconImageStyle } from '../../styles/iconStyles';
function AiChat({ size, isActive }: { size: number, isActive?: boolean   }) {
  const styles = {
    ...iconImageStyle,
    filter: "none",
    transform: isActive ? 'scale(1.01) translateY(-3px)' : 'scale(1)',
    transition: 'all 0.3s ease',
    boxShadow: isActive ? '0 4px 8px rgba(24, 144, 255, 0.3)' : 'none',
    borderRadius: isActive ? '8px' : '0',
    padding: '5px 5px 5px',
  };
  
      return (
        <img 
        src="/images/logo/ai_image.png" 
        alt="Logo"  
        style={styles}
      />
    )
  }
  
  export default AiChat