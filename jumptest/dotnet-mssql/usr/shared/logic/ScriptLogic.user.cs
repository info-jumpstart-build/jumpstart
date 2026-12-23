
using System;


namespace jumptest
{
   
    public interface IScriptUserLogic : IScriptLogic
    {
        // User-defined methods
    }

    public class ScriptUserLogic : ScriptLogic, IScriptUserLogic
    {
        public ScriptUserLogic()
        {
           
        }
        
    }
}

