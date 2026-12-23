
using System;


namespace jumptest
{
   
    public interface IScriptTypeUserLogic : IScriptTypeLogic
    {
        // User-defined methods
    }

    public class ScriptTypeUserLogic : ScriptTypeLogic, IScriptTypeUserLogic
    {
        public ScriptTypeUserLogic()
        {
           
        }
        
    }
}

